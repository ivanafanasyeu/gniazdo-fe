export const locales = ['en', 'pl', 'uk', 'be'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';

export const localeNames: Record<Locale, string> = {
	en: 'English',
	pl: 'Polski',
	uk: 'Українська',
	be: 'Беларуская',
};

export function isLocale(value: string | undefined): value is Locale {
	return locales.some((locale) => locale === value);
}

export function localizePath(path: `/${string}`, locale: Locale): string {
	return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

const NOT_A_PAGE = /^\/_|^\/api(\/|$)|\.[a-z0-9]+$/i;

export function addMissingLocale(
	pathname: string,
	language: string | undefined,
): string | undefined {
	if (isLocale(pathname.split('/')[1]) || NOT_A_PAGE.test(pathname)) return undefined;
	return localizePath(`/${pathname.slice(1)}`, isLocale(language) ? language : defaultLocale);
}
