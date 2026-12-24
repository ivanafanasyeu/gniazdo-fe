import { createReadStream, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { MAP_FILE } from '../src/lib/map.ts';

const FILE = 'map-data/base.pmtiles';

interface DevServer {
	middlewares: {
		use(path: string, handle: (request: IncomingMessage, response: ServerResponse) => void): void;
	};
}

/** Stands in for the reverse proxy, which serves the file in production. Not part of the build. */
export function serveMapFile() {
	return {
		name: 'serve-map-file',
		apply: 'serve' as const,
		configureServer(server: DevServer) {
			server.middlewares.use(MAP_FILE, (request, response) => {
				const size = statSync(FILE, { throwIfNoEntry: false })?.size ?? 0;
				const [, from, to] = /^bytes=(\d+)-(\d+)$/.exec(request.headers.range ?? '') ?? [];
				const start = Number(from);
				const end = Math.min(Number(to), size - 1);
				if (size === 0) return void response.writeHead(404).end();
				// Without a range it would send gigabytes.
				if (!(start <= end)) return void response.writeHead(416).end();
				response.writeHead(206, {
					'content-type': 'application/octet-stream',
					'content-length': end - start + 1,
					'content-range': `bytes ${start}-${end}/${size}`,
				});
				createReadStream(FILE, { start, end }).pipe(response);
			});
		},
	};
}
