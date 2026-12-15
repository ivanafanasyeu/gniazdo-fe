import { API_URL } from 'astro:env/server';
import createClient from 'openapi-fetch';

import type { paths } from './schema.d.ts';
import { sessionCookie } from './session-cookie.ts';

/**
 * For server-rendered pages: calls the backend as the visitor.
 * Create one per request and never share it, or one visitor's session could serve another.
 */
export function createServerApi(request: Request) {
	const cookie = sessionCookie(request.headers.get('cookie'));
	return createClient<paths>({ baseUrl: API_URL, headers: cookie ? { cookie } : {} });
}
