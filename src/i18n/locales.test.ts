import { describe, expect, it } from 'vitest';

import { addMissingLocale, localizePath } from './locales.ts';

describe('localizePath', () => {
	it('puts every language in the address', () => {
		expect(localizePath('/browse', 'en')).toBe('/en/browse');
		expect(localizePath('/browse', 'pl')).toBe('/pl/browse');
		expect(localizePath('/', 'uk')).toBe('/uk');
	});
});

describe('addMissingLocale', () => {
	it('uses English by default', () => {
		expect(addMissingLocale('/', undefined)).toBe('/en');
		expect(addMissingLocale('/login', undefined)).toBe('/en/login');
	});

	it('uses the language of the account when the site has it', () => {
		expect(addMissingLocale('/verify-email', 'uk')).toBe('/uk/verify-email');
		expect(addMissingLocale('/verify-email', 'de')).toBe('/en/verify-email');
	});

	it.each(['/en', '/pl/', '/be/login'])('leaves %s alone', (path) => {
		expect(addMissingLocale(path, 'uk')).toBeUndefined();
	});

	it.each(['/api', '/api/auth/sign-up'])('leaves the backend address %s alone', (path) => {
		expect(addMissingLocale(path, 'uk')).toBeUndefined();
	});

	it('still redirects pages that only start with the same letters', () => {
		expect(addMissingLocale('/apiary', undefined)).toBe('/en/apiary');
	});

	it.each(['/robots.txt', '/_astro/missing.js', '/_image'])('leaves the file %s alone', (path) => {
		expect(addMissingLocale(path, undefined)).toBeUndefined();
	});
});
