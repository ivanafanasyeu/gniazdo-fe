import { describe, expect, it } from 'vitest';

import { safeReturnUrl, withReturnUrl } from './return-url.ts';

describe('safeReturnUrl', () => {
	it.each(['/', '/en', '/buildings/1?page=2#reviews', '/reviews/create?building=1'])(
		'keeps %s',
		(path) => {
			expect(safeReturnUrl(path)).toBe(path);
		},
	);

	it.each([
		null,
		'',
		'browse',
		'https://evil.example',
		'//evil.example',
		'/\\evil.example',
		'\\\\evil.example',
		'/\t/evil.example',
		'/.//evil.example',
		'/a/..//evil.example',
		' //evil.example',
		'javascript:alert(1)',
		'http://',
	])('rejects %j', (value) => {
		expect(safeReturnUrl(value)).toBeUndefined();
	});
});

describe('withReturnUrl', () => {
	it('passes a safe address on, encoded', () => {
		expect(withReturnUrl('/en/login', '/en/browse?q=a&b=c')).toBe(
			'/en/login?return_url=%2Fen%2Fbrowse%3Fq%3Da%26b%3Dc',
		);
	});

	it('leaves it out when there is none', () => {
		expect(withReturnUrl('/login', undefined)).toBe('/login');
	});
});
