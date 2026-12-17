import { useTranslations } from '../i18n/index.ts';
import type { Locale } from '../i18n/locales.ts';

const intlLocale = (locale: Locale) => (locale === 'en' ? 'en-GB' : locale);

export function formatReviewCount(count: number, locale: Locale): string {
	const rule = new Intl.PluralRules(locale).select(count);
	const form = rule === 'one' || rule === 'few' || rule === 'many' ? rule : 'other';
	return `${count} ${useTranslations(locale)(`reviewCount.${form}`)}`;
}

export function formatScore(score: number, locale: Locale): string {
	return score.toLocaleString(intlLocale(locale), {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
	});
}

const formatMonth = (month: string) => `${month.slice(5)}.${month.slice(0, 4)}`;

export function formatPeriod(from: string, to: string | null, locale: Locale): string {
	return `${formatMonth(from)} – ${to ? formatMonth(to) : useTranslations(locale)('review.present')}`;
}

export function formatFloor(floor: number, locale: Locale): string {
	return `${useTranslations(locale)('review.floor')} ${floor}`;
}

export function formatDay(timestamp: string, locale: Locale): string {
	return new Date(timestamp).toLocaleDateString(intlLocale(locale), {
		dateStyle: 'long',
		timeZone: 'Europe/Warsaw',
	});
}

export function formatCountry(code: string, locale: Locale): string {
	return new Intl.DisplayNames(intlLocale(locale), { type: 'region' }).of(code) ?? code;
}

export function monthNames(locale: Locale): string[] {
	const { format } = new Intl.DateTimeFormat(intlLocale(locale), { month: 'long' });
	return Array.from({ length: 12 }, (_, month) => format(new Date(2026, month, 15)));
}
