import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

import type { Answer, Recorded } from './protocol.ts';

// Stands in for gniazdo-be. Each test is a scenario of its own, picked by the session cookie,
// which the site forwards on server-side calls too (src/lib/api/server.ts).
const [port] = process.argv.slice(2).map(Number);
const SESSION = /(?:^|;\s*)__Host-sid=([^;]+)/;

interface Scenario {
	answers: Answer[];
	fallbacks: Answer[];
	requests: Recorded[];
}

const scenarios = new Map<string, Scenario>();

function matches(answer: Answer, request: Omit<Recorded, 'answered'>): boolean {
	if (answer.method !== request.method) return false;
	const pattern = new RegExp(`^${answer.path.replaceAll(/\{[^}]+\}/g, '[^/]+')}$`);
	if (!pattern.test(request.path)) return false;
	return Object.entries(answer.query ?? {}).every(([key, value]) => request.query[key] === value);
}

async function readBody(request: IncomingMessage): Promise<unknown> {
	const chunks: Buffer[] = [];
	for await (const chunk of request) chunks.push(chunk as Buffer);
	const text = Buffer.concat(chunks).toString();
	if (!text) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

function send(response: ServerResponse, status: number, body?: unknown, headers = {}): void {
	if (body === undefined) {
		response.writeHead(status, headers).end();
		return;
	}
	response.writeHead(status, { 'content-type': 'application/json', ...headers });
	response.end(JSON.stringify(body));
}

async function control(request: IncomingMessage, response: ServerResponse, url: URL) {
	const [, , id, what] = url.pathname.split('/');
	if (!id) return send(response, 404);
	if (request.method === 'DELETE') {
		scenarios.delete(id);
		return send(response, 204);
	}
	const scenario = scenarios.get(id) ?? { answers: [], fallbacks: [], requests: [] };
	scenarios.set(id, scenario);
	if (request.method === 'GET' && what === 'requests')
		return send(response, 200, scenario.requests);
	if (request.method === 'POST' && what === 'answers') {
		const answer = (await readBody(request)) as Answer & { fallback?: boolean };
		(answer.fallback ? scenario.fallbacks : scenario.answers).push(answer);
		return send(response, 204);
	}
	return send(response, 404);
}

createServer(async (request, response) => {
	const url = new URL(request.url ?? '/', 'http://mock');
	if (url.pathname === '/ready') return send(response, 204);
	if (url.pathname.startsWith('/__mock/')) return control(request, response, url);
	// Through the site's address, so the browser keeps the cookie as it would the backend's.
	const session = /^\/api\/__mock\/session\/([\w-]+)$/.exec(url.pathname)?.[1];
	if (session) {
		const cookie = `__Host-sid=${session}; Path=/; Secure; HttpOnly; SameSite=Lax`;
		return send(response, 204, undefined, { 'set-cookie': cookie });
	}

	const call = {
		method: request.method ?? 'GET',
		path: url.pathname,
		query: Object.fromEntries(url.searchParams),
		body: await readBody(request),
		forwardedFor: request.headers['x-forwarded-for']?.toString(),
	};
	const id = SESSION.exec(request.headers.cookie ?? '')?.[1];
	const scenario = id ? scenarios.get(id) : undefined;
	if (!scenario) {
		console.error(`No scenario for ${call.method} ${call.path}`);
		return send(response, 500);
	}
	const index = scenario.answers.findLastIndex((answer) => matches(answer, call));
	const answer =
		index >= 0
			? scenario.answers[index]
			: scenario.fallbacks.find((fallback) => matches(fallback, call));
	scenario.requests.push({ ...call, answered: answer !== undefined });
	if (!answer) return send(response, 500);
	if (answer.times !== undefined && --answer.times <= 0) scenario.answers.splice(index, 1);
	scenario.answers.push(...(answer.after ?? []));
	send(response, answer.status, answer.body, answer.headers);
}).listen(port, 'localhost');
