import { randomUUID } from 'node:crypto';

import { test as base, expect } from '@playwright/test';

import type { paths } from '../../src/lib/api/schema.d.ts';
import type { Answer, Recorded } from '../mock/protocol.ts';

export const MOCK_URL = 'http://localhost:3929';

type Path = keyof paths;
type Lower = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Method<P extends Path> = {
	[M in Lower]: [NonNullable<paths[P][M]>] extends [never] ? never : Uppercase<M>;
}[Lower];
type Operation<P extends Path, M extends Method<P>> = NonNullable<paths[P][Lowercase<M>]>;
type Responses<P extends Path, M extends Method<P>> =
	Operation<P, M> extends { responses: infer R } ? R : never;
type Status<P extends Path, M extends Method<P>> = keyof Responses<P, M> & number;
type Body<P extends Path, M extends Method<P>, S extends Status<P, M>> = Responses<
	P,
	M
>[S] extends { content: { 'application/json': infer T } }
	? T
	: undefined;

export interface Options {
	/** Fills the path's `{name}` parts; left out, they match anything. */
	path?: Record<string, string>;
	query?: Record<string, string>;
	headers?: Record<string, string>;
	/** Used up after this many calls. */
	times?: number;
	/** Answers that take effect once this one is used, such as `GET /api/me` after signing in. */
	after?: Answer[];
}

type Rest<B> = undefined extends B ? [body?: B, options?: Options] : [body: B, options?: Options];

/** An answer typed from openapi.json: after `pnpm api:sync`, one the API no longer allows fails typecheck. */
export function reply<P extends Path, M extends Method<P>, S extends Status<P, M>>(
	method: M,
	path: P,
	status: S,
	...[body, options = {}]: Rest<Body<P, M, S>>
): Answer {
	const { path: values = {}, ...rest } = options;
	const filled = path.replaceAll(/\{([^}]+)\}/g, (part, name: string) => values[name] ?? part);
	return { method, path: filled, status, body, ...rest };
}

/** The newest answer that matches is used, so a test changes an answer by adding another. */
export class MockApi {
	constructor(readonly scenario: string) {}

	answer<P extends Path, M extends Method<P>, S extends Status<P, M>>(
		method: M,
		path: P,
		status: S,
		...rest: Rest<Body<P, M, S>>
	): Promise<void> {
		return this.add(reply(method, path, status, ...rest));
	}

	/** Any status at all, for answers the API doesn't describe, such as a broken proxy. */
	broken(method: string, path: Path, options: Pick<Options, 'times'> = {}): Promise<void> {
		return this.add({ method, path, status: 502, body: 'oops', ...options });
	}

	async add(answer: Answer & { fallback?: boolean }): Promise<void> {
		const response = await fetch(`${MOCK_URL}/__mock/${this.scenario}/answers`, {
			method: 'POST',
			body: JSON.stringify(answer),
		});
		if (!response.ok) throw new Error(`The mock refused ${answer.method} ${answer.path}`);
	}

	async requests(method?: string, path?: Path): Promise<Recorded[]> {
		const response = await fetch(`${MOCK_URL}/__mock/${this.scenario}/requests`);
		const all = (await response.json()) as Recorded[];
		const pattern = path && new RegExp(`^${path.replaceAll(/\{[^}]+\}/g, '[^/]+')}$`);
		return all.filter(
			(call) => (!method || call.method === method) && (!pattern || pattern.test(call.path)),
		);
	}

	/** The body of the last such call. */
	async sent(method: string, path: Path): Promise<unknown> {
		return (await this.requests(method, path)).at(-1)?.body;
	}
}

export const test = base.extend<{ api: MockApi }>({
	api: async ({ context }, use) => {
		const api = new MockApi(randomUUID());
		const answer = await context.request.get(`/api/__mock/session/${api.scenario}`);
		expect(answer.status(), 'the mock gave the session cookie').toBe(204);
		await api.add({
			method: 'GET',
			path: '/api/me',
			status: 401,
			body: unauthorized,
			fallback: true,
		});
		await use(api);
		const unanswered = (await api.requests()).filter(({ answered }) => !answered);
		await fetch(`${MOCK_URL}/__mock/${api.scenario}`, { method: 'DELETE' });
		expect(
			unanswered.map(({ method, path }) => `${method} ${path}`),
			'API calls without a mocked answer',
		).toEqual([]);
	},
});

const unauthorized = {
	statusCode: 401,
	error: 'Unauthorized',
	message: 'Not signed in',
	code: 'UNAUTHORIZED',
};

export { expect };
