import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (_context, next) => {
	const response = await next();
	response.headers.set('X-Content-Type-Options', 'nosniff');
	// Email links carry a token in the URL, so never send the full URL elsewhere.
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Frame-Options', 'DENY');
	return response;
});
