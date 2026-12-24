import { API_URL } from 'astro:env/server';
import createClient from 'openapi-fetch';

import { forwardedFor } from './forwarded-for.ts';
import type { paths } from './schema.d.ts';
import { sessionCookie } from './session-cookie.ts';

interface Visit {
	request: Request;
	clientAddress: string;
}

/** Create one per request and never share it, or one visitor's session could serve another. */
export function createServerApi({ request, clientAddress }: Visit) {
	const cookie = sessionCookie(request.headers.get('cookie'));
	const visitor = forwardedFor(request.headers.get('x-forwarded-for'), clientAddress);
	return createClient<paths>({
		baseUrl: API_URL,
		headers: { ...(cookie && { cookie }), 'x-forwarded-for': visitor },
	});
}
