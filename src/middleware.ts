import type { APIContext } from 'astro';
import { defineMiddleware } from 'astro:middleware';

import { addMissingLocale } from './i18n/locales.ts';
import { createServerApi } from './lib/api/server.ts';
import { sessionCookie } from './lib/api/session-cookie.ts';

async function loadUser(context: APIContext): Promise<App.Locals['user']> {
	try {
		const { data } = await createServerApi(context).GET('/api/me');
		return data ?? null;
	} catch {
		console.error('Could not load the visitor: no answer from the backend');
		return null;
	}
}

export const onRequest = defineMiddleware(async (context, next) => {
	const hasSession = sessionCookie(context.request.headers.get('cookie')) !== undefined;
	context.locals.user = hasSession ? await loadUser(context) : null;

	const localized = addMissingLocale(context.url.pathname, context.locals.user?.language);
	const response = localized ? context.redirect(localized + context.url.search) : await next();
	response.headers.set('X-Content-Type-Options', 'nosniff');
	// Email links carry a token in the URL, so never send the full URL elsewhere.
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.append('Vary', 'Cookie');
	if (hasSession) response.headers.set('Cache-Control', 'private, no-store');
	return response;
});
