export const locales = ['pl', 'en', 'uk', 'be'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'pl';

export const localeNames: Record<Locale, string> = {
	pl: 'Polski',
	en: 'English',
	uk: 'Українська',
	be: 'Беларуская',
};

export function isLocale(value: string | undefined): value is Locale {
	return locales.some((locale) => locale === value);
}

/**
 * Locale from the `[...locale]` route segment; undefined means "not found".
 * `/pl` is rejected so each page has one address.
 */
export function localeFromParam(param: string | undefined): Locale | undefined {
	if (param === undefined) return defaultLocale;
	return isLocale(param) && param !== defaultLocale ? param : undefined;
}

export function localizePath(path: `/${string}`, locale: Locale): string {
	if (locale === defaultLocale) return path;
	return path === '/' ? `/${locale}` : `/${locale}${path}`;
}
