import createClient from 'openapi-fetch';

import type { paths } from './schema.d.ts';

/** For browser code: same origin, so the session cookie is sent by the browser. */
export const api = createClient<paths>({ baseUrl: '/' });
