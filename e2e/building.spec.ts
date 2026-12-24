import { randomUUID } from 'node:crypto';

import { useTranslations } from '../src/i18n/index.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';
import { building, failure, review, showBuilding, signIn } from './support/data.ts';
import { expect, type MockApi, test } from './support/mock.ts';

const t = useTranslations('en');

test("the backend gets the visitor's address, for its rate limits", async ({ page, api }) => {
	const place = await showBuilding(api, []);
	await signIn(api);
	await page.setExtraHTTPHeaders({ 'X-Forwarded-For': '203.0.113.7' });
	await page.goto(`/en/buildings/${place.id}`);
	for (const path of ['/api/me', '/api/buildings/{id}'] as const) {
		const [call] = await api.requests('GET', path);
		expect(call?.forwardedFor, path).toMatch(/^203\.0\.113\.7, (::1|(::ffff:)?127\.0\.0\.1)$/);
	}
});

test('a building shows its scores and reviews', async ({ page, api }) => {
	const place = building();
	const older = review(place, {
		residentType: 'owner',
		livedFrom: '2019-04',
		floor: 5,
		position: ['s', 'w'],
		description: 'Warm in winter.\n<b>Parking</b> is hard to find.',
		ratings: { comfort: null, temperature: 4, parking: 2 },
	});
	const newer = review(place, {
		livedFrom: '2022-09',
		livedTo: '2025-06',
		floor: 0,
		ratings: { comfort: null, temperature: 5 },
	});
	await showBuilding(api, [newer, older], { id: place.id });
	await api.answer('GET', '/api/reviews/{id}', 200, older, { path: { id: older.id } });
	const errors = collectErrors(page);
	await page.goto(`/en/buildings/${place.id}`);

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Przykładowa 12');
	await expect(page.getByText('00-000 Przykładowo, Poland')).toBeVisible();
	await expect(page.getByText('3.3 / 5')).toBeVisible();
	await expect(page.getByText('2 reviews')).toBeVisible();

	const scores = page.getByRole('region', { name: t('building.scores') });
	const score = (name: string) => scores.getByRole('listitem').filter({ hasText: name });
	await expect(score('Temperature')).toContainText(/4\.5\s*\(2\)/);
	await expect(score('Parking')).toContainText(/2\.0\s*\(1\)/);
	await expect(score('Comfort')).toContainText('none');

	const reviews = page.getByRole('region', { name: t('building.reviews') }).getByRole('article');
	await expect(reviews).toHaveCount(2);
	await expect(reviews.nth(0)).toContainText('Tenant');
	await expect(reviews.nth(0)).toContainText('09.2022 – 06.2025 · floor 0');
	await expect(reviews.nth(1)).toContainText('Owner');
	await expect(reviews.nth(1)).toContainText('04.2019 – present · floor 5 · south, west');
	await expect(reviews.nth(1)).toContainText('<b>Parking</b> is hard to find.');
	await expect(reviews.nth(1)).toContainText('2/5');
	await expectAccessible(page);

	await reviews
		.nth(1)
		.getByRole('link', { name: t('review.link') })
		.click();
	await expect(page).toHaveURL(`/en/reviews/${older.id}`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.title'));
	await expect(page.getByRole('article')).toContainText('Warm in winter.');

	await page.getByRole('link', { name: t('review.seeAll') }).click();
	await expect(page).toHaveURL(`/en/buildings/${place.id}`);
	expect(errors).toEqual([]);
});

test('logging in leads back to the building', async ({ page, api }) => {
	const { id } = await showBuilding(api, [review(building())]);
	await page.goto(`/en/buildings/${id}`);
	await page.getByRole('link', { name: t('nav.logIn') }).click();
	await expect(page).toHaveURL(`/en/login?return_url=%2Fen%2Fbuildings%2F${id}`);
});

async function elevenReviews(api: MockApi) {
	const place = building();
	const newest = Array.from({ length: 10 }, () => review(place));
	const oldest = review(place, { description: 'The oldest one' });
	const shown = await showBuilding(api, [...newest, oldest], { id: place.id });
	const path = { id: place.id };
	await api.answer(
		'GET',
		'/api/buildings/{id}/reviews',
		200,
		{ items: newest, nextCursor: 'c1' },
		{ path },
	);
	await api.answer(
		'GET',
		'/api/buildings/{id}/reviews',
		200,
		{ items: [oldest], nextCursor: null },
		{
			path,
			query: { cursor: 'c1' },
		},
	);
	return shown.id;
}

test.describe('many reviews', () => {
	test('more are added to the list', async ({ page, api }) => {
		await page.goto(`/en/buildings/${await elevenReviews(api)}`);
		const reviews = page.getByRole('article');
		await expect(page.getByText('11 reviews')).toBeVisible();
		await expect(reviews).toHaveCount(10);

		await page.getByRole('link', { name: t('building.moreReviews') }).click();
		await expect(reviews).toHaveCount(11);
		await expect(reviews.last()).toContainText('The oldest one');
		await expect(reviews.last()).toBeFocused();
		await expect(page.getByRole('link', { name: t('building.moreReviews') })).toBeHidden();
		await expectAccessible(page);
	});

	test.describe('without JavaScript', () => {
		test.use({ javaScriptEnabled: false });

		test('more are on the next page', async ({ page, api }) => {
			await page.goto(`/en/buildings/${await elevenReviews(api)}`);
			await page.getByRole('link', { name: t('building.moreReviews') }).click();
			await expect(page.getByRole('article')).toHaveCount(1);
			await expect(page.getByRole('article')).toContainText('The oldest one');
			await page.getByRole('link', { name: t('building.newestReviews') }).click();
			await expect(page.getByRole('article')).toHaveCount(10);
		});
	});
});

test('a building without reviews has no scores', async ({ page, api }) => {
	const { id } = await showBuilding(api, []);
	await page.goto(`/en/buildings/${id}`);
	await expect(page.getByText(t('building.noReviews'))).toBeVisible();
	await expect(page.getByRole('article')).toHaveCount(0);
	await expect(page.getByText('/ 5')).toHaveCount(0);
	await expectAccessible(page);
});

test('the author sees why their review is held, or that it was removed', async ({ page, api }) => {
	await signIn(api);
	const place = building();
	const held = review(place, {
		isMine: true,
		status: 'held',
		holdReasons: ['email'],
		description: 'Write to anna@example.com',
	});
	const removed = review(place, { isMine: true, status: 'removed' });
	await api.answer('GET', '/api/reviews/{id}', 200, held, { path: { id: held.id } });
	await api.answer('GET', '/api/reviews/{id}', 200, removed, { path: { id: removed.id } });

	await page.goto(`/en/reviews/${held.id}`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.yours'));
	await expect(page.getByText(t('review.heldTitle'))).toBeVisible();
	await expect(page.getByRole('article')).toContainText('anna@example.com');
	await expectAccessible(page);

	await page.goto(`/en/reviews/${removed.id}`);
	await expect(page.getByText(t('review.removedTitle'))).toBeVisible();
	await expectAccessible(page);
});

test('unknown buildings and reviews are not found', async ({ page, api }) => {
	await api.answer('GET', '/api/buildings/{id}', 404, failure(404, 'BUILDING_NOT_FOUND'));
	await api.answer('GET', '/api/buildings/{id}/reviews', 404, failure(404, 'BUILDING_NOT_FOUND'));
	await api.answer('GET', '/api/reviews/{id}', 404, failure(404, 'REVIEW_NOT_FOUND'));
	await api.answer('GET', '/api/buildings/{id}', 400, failure(400, 'VALIDATION_FAILED'), {
		path: { id: 'nope' },
	});
	await api.answer('GET', '/api/buildings/{id}/reviews', 400, failure(400, 'VALIDATION_FAILED'), {
		path: { id: 'nope' },
	});
	await api.answer('GET', '/api/reviews/{id}', 400, failure(400, 'VALIDATION_FAILED'), {
		path: { id: 'nope' },
	});
	for (const [path, title] of [
		['buildings', 'building.missingTitle'],
		['reviews', 'review.missingTitle'],
	] as const) {
		for (const id of [randomUUID(), 'nope']) {
			const response = await page.goto(`/en/${path}/${id}`);
			expect(response?.status(), `${path}/${id}`).toBe(404);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(t(title));
			await expectAccessible(page);
		}
	}
});

test('says so when the backend is down', async ({ page }) => {
	const siteWithoutBackend = 'http://localhost:4331';
	const response = await page.goto(`${siteWithoutBackend}/pl/buildings/${randomUUID()}`);
	expect(response?.status()).toBe(500);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		useTranslations('pl')('serverError.title'),
	);
	await expectAccessible(page);
});
