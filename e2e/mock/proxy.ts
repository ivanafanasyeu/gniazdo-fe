import { createServer, request as forward } from 'node:http';

// Site and API on one address, as the reverse proxy does in production.
const [port, site, api] = process.argv.slice(2).map(Number);

createServer((request, response) => {
	const upstream = forward(
		{
			host: 'localhost',
			port: request.url?.startsWith('/api/') ? api : site,
			method: request.method,
			path: request.url,
			headers: request.headers,
		},
		(answer) => {
			response.writeHead(answer.statusCode ?? 502, answer.headers);
			answer.pipe(response);
		},
	);
	upstream.on('error', () => {
		if (!response.headersSent) response.writeHead(502);
		response.end();
	});
	request.pipe(upstream);
}).listen(port, 'localhost');
