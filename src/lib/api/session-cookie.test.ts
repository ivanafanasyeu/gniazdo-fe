import { expect, it } from 'vitest';

import { sessionCookie } from './session-cookie.ts';

it('keeps only the session cookie', () => {
	expect(sessionCookie('theme=dark; __Host-sid=abc=; other=1')).toBe('__Host-sid=abc=');
});

it.each([null, '', 'theme=dark', 'x__Host-sid=abc'])('finds nothing in %j', (header) => {
	expect(sessionCookie(header)).toBeUndefined();
});
