import { describe, expect, it } from 'vitest';

import { localeFromParam, localizePath } from './locales.ts';

describe('localeFromParam', () => {
	it('uses Polish when there is no prefix', () => {
		expect(localeFromParam(undefined)).toBe('pl');
	});

	it.each(['en', 'uk', 'be'])('accepts /%s', (locale) => {
		expect(localeFromParam(locale)).toBe(locale);
	});

	it.each(['pl', 'de', 'EN', 'en/extra', ''])('rejects "%s"', (param) => {
		expect(localeFromParam(param)).toBeUndefined();
	});
});

describe('localizePath', () => {
	it('adds a prefix for every language but Polish', () => {
		expect(localizePath('/browse', 'pl')).toBe('/browse');
		expect(localizePath('/browse', 'uk')).toBe('/uk/browse');
		expect(localizePath('/', 'pl')).toBe('/');
		expect(localizePath('/', 'be')).toBe('/be');
	});
});
