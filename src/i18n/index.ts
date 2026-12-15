import { be } from './be.ts';
import { en } from './en.ts';
import type { Locale } from './locales.ts';
import { type MessageKey, type Messages, pl } from './pl.ts';
import { uk } from './uk.ts';

const messages: Record<Locale, Messages> = { pl, en, uk, be };

export function useTranslations(locale: Locale) {
	return (key: MessageKey): string => messages[locale][key];
}
