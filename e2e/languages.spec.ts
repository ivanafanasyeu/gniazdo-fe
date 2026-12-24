import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';

import { locales, localizePath } from '../src/i18n/locales.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';
import { building, review, showBuilding, signIn } from './support/data.ts';
import { mapBuilding, mapGroup, stubMap } from './support/map.ts';
import { expect, test } from './support/mock.ts';

async function sweep(page: Page, paths: `/${string}`[]) {
	const errors = collectErrors(page);
	for (const locale of locales) {
		for (const path of paths) {
			await page.goto(localizePath(path, locale));
			await expect(page.locator('html'), path).toHaveAttribute('lang', locale);
			await expectAccessible(page);
		}
	}
	expect(errors).toEqual([]);
}

test('every page reads well in every language, signed out', async ({ page, api }) => {
	test.slow();
	const shown = await showBuilding(api, []);
	const published = review(shown, { description: 'Warm in winter.' });
	await api.answer('GET', '/api/reviews/{id}', 200, published, { path: { id: published.id } });
	await stubMap(page);
	await api.answer('GET', '/api/map/buildings', 200, { items: [mapBuilding(), mapGroup()] });
	await sweep(page, [
		'/',
		'/browse',
		'/map',
		'/login',
		'/registration',
		'/verify-email',
		'/forgot-password',
		'/reset-password',
		'/delete-account',
		`/buildings/${shown.id}`,
		`/reviews/${published.id}`,
	]);
});

test('every page reads well in every language, signed in', async ({ page, api }) => {
	test.slow();
	await signIn(api, { emailVerified: false });
	const place = building();
	const mine = review(place, { isMine: true, status: 'held', holdReasons: ['email'] });
	await api.answer('GET', '/api/buildings/{id}', 200, place, { path: { id: place.id } });
	await api.answer('GET', '/api/reviews/{id}', 200, mine, { path: { id: mine.id } });
	await api.answer('GET', '/api/me/reviews', 200, [mine]);
	await api.answer('GET', '/api/auth/sessions', 200, [
		{
			id: randomUUID(),
			createdAt: '2026-12-01T10:00:00.000Z',
			lastActiveAt: '2026-12-01T10:00:00.000Z',
			expiresAt: '2027-01-01T10:00:00.000Z',
			current: true,
			userAgent: 'Mozilla/5.0 (Windows NT 10.0; rv:146.0) Gecko/20100101 Firefox/146.0',
		},
	]);
	const other = building();
	await api.answer('GET', '/api/buildings/{id}', 200, other, { path: { id: other.id } });
	await sweep(page, [
		'/check-email',
		'/account',
		'/account/devices',
		'/account/reviews',
		'/reviews/create',
		`/reviews/create?building=${other.id}`,
		`/reviews/${mine.id}`,
		`/reviews/${mine.id}/edit`,
	]);
});
