import { be } from './be.ts';
import { en, type MessageKey, type Messages } from './en.ts';
import type { Locale } from './locales.ts';
import { pl } from './pl.ts';
import { uk } from './uk.ts';

const messages: Record<Locale, Messages> = { en, pl, uk, be };

export function useTranslations(locale: Locale) {
	return (key: MessageKey): string => messages[locale][key];
}
