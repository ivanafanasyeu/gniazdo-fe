import { describe, expect, it } from 'vitest';

import { formatDay, formatFloor, formatPeriod, formatReviewCount, formatScore } from './format.ts';

describe('formatReviewCount', () => {
	it.each([
		['en', 1, '1 review'],
		['en', 2, '2 reviews'],
		['pl', 1, '1 opinia'],
		['pl', 3, '3 opinie'],
		['pl', 12, '12 opinii'],
		['pl', 22, '22 opinie'],
		['uk', 21, '21 відгук'],
		['uk', 5, '5 відгуків'],
		['be', 4, '4 водгукі'],
		['be', 11, '11 водгукаў'],
	] as const)('%s, %i', (locale, count, text) => {
		expect(formatReviewCount(count, locale)).toBe(text);
	});
});

it('formats scores with one decimal, the way the language does', () => {
	expect(formatScore(4, 'en')).toBe('4.0');
	expect(formatScore(3.6, 'pl')).toBe('3,6');
});

it('formats a stay that has ended and one that has not', () => {
	expect(formatPeriod('2022-09', '2025-06', 'en')).toBe('09.2022 – 06.2025');
	expect(formatPeriod('2022-09', null, 'pl')).toBe('09.2022 – obecnie');
});

it('formats days in Polish time', () => {
	expect(formatDay('2026-11-17T23:30:00.000Z', 'en')).toBe('18 November 2026');
	expect(formatDay('2026-11-18T12:00:00.000Z', 'pl')).toBe('18 listopada 2026');
});

it.each([
	['en', 'floor 0'],
	['pl', 'piętro 0'],
	['uk', 'поверх 0'],
	['be', 'паверх 0'],
] as const)('shows the floor as a number only (%s)', (locale, text) => {
	expect(formatFloor(0, locale)).toBe(text);
});
