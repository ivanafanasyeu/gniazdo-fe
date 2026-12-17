import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales } from '../src/i18n/locales.ts';
import {
	newBuilding,
	postReview,
	postReviewAsSomeoneElse,
	removeAsModerator,
	signUp,
} from './support/backend.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';

const t = useTranslations('en');

test('a building shows its scores and reviews', async ({ page, baseURL }) => {
	const first = await postReviewAsSomeoneElse(baseURL, {
		building: newBuilding(),
		residentType: 'owner',
		livedFrom: '2019-04',
		floor: 5,
		position: ['s', 'w'],
		description: 'Warm in winter.\n<b>Parking</b> is hard to find.',
		ratings: { temperature: 4, parking: 2 },
	});
	await postReviewAsSomeoneElse(baseURL, {
		building: { id: first.buildingId },
		livedFrom: '2022-09',
		livedTo: '2025-06',
		floor: 0,
		ratings: { temperature: 5 },
	});

	const errors = collectErrors(page);
	await page.goto(`/en/buildings/${first.buildingId}`);

	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Przykładowa \d+$/);
	await expect(page.getByText('00-000 Przykładowo, Poland')).toBeVisible();
	await expect(page.getByText('3.3 / 5')).toBeVisible();
	await expect(page.getByText('2 reviews')).toBeVisible();

	const scores = page.getByRole('region', { name: t('building.scores') });
	await expect(scores.getByRole('listitem').filter({ hasText: 'Temperature' })).toContainText(
		/4\.5\s*\(2\)/,
	);
	await expect(scores.getByRole('listitem').filter({ hasText: 'Parking' })).toContainText(
		/2\.0\s*\(1\)/,
	);
	await expect(scores.getByRole('listitem').filter({ hasText: 'Comfort' })).toContainText('none');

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
	await expect(page).toHaveURL(`/en/reviews/${first.id}`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.title'));
	await expect(page.getByRole('article')).toContainText('Warm in winter.');
	await expectAccessible(page);

	await page.getByRole('link', { name: t('review.seeAll') }).click();
	await expect(page).toHaveURL(`/en/buildings/${first.buildingId}`);
	expect(errors).toEqual([]);
});

test('works in every language', async ({ page, baseURL }) => {
	const { id, buildingId } = await postReviewAsSomeoneElse(baseURL, { building: newBuilding() });
	const errors = collectErrors(page);
	for (const locale of locales) {
		const translate = useTranslations(locale);
		await page.goto(`/${locale}/buildings/${buildingId}`);
		await expect(page.getByText(`1 ${translate('reviewCount.one')}`)).toBeVisible();
		await expect(page.getByText(translate('building.oneReview'))).toBeVisible();
		await expectAccessible(page);
		await page.goto(`/${locale}/reviews/${id}`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(translate('review.title'));
		await expectAccessible(page);
	}
	expect(errors).toEqual([]);
});

test('logging in leads back to the building', async ({ page, baseURL }) => {
	const { buildingId } = await postReviewAsSomeoneElse(baseURL, { building: newBuilding() });
	await page.goto(`/en/buildings/${buildingId}`);
	await page.getByRole('link', { name: t('nav.logIn') }).click();
	await expect(page).toHaveURL(`/en/login?return_url=%2Fen%2Fbuildings%2F${buildingId}`);
});

test.describe('many reviews', () => {
	let buildingId: string;

	test.beforeAll(async ({ baseURL }) => {
		({ buildingId } = await postReviewAsSomeoneElse(baseURL, {
			building: newBuilding(),
			description: 'The oldest one',
		}));
		const building = { id: buildingId };
		await Promise.all(
			Array.from({ length: 10 }, () => postReviewAsSomeoneElse(baseURL, { building })),
		);
	});

	test('more are added to the list', async ({ page }) => {
		await page.goto(`/en/buildings/${buildingId}`);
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

		test('more are on the next page', async ({ page }) => {
			await page.goto(`/en/buildings/${buildingId}`);
			await page.getByRole('link', { name: t('building.moreReviews') }).click();
			await expect(page.getByRole('article')).toHaveCount(1);
			await expect(page.getByRole('article')).toContainText('The oldest one');
			await page.getByRole('link', { name: t('building.newestReviews') }).click();
			await expect(page.getByRole('article')).toHaveCount(10);
		});
	});
});

test('a building whose only review was deleted has no scores', async ({ page }) => {
	await signUp(page.request, { verified: true });
	const review = await postReview(page.request, { building: newBuilding() });
	await page.request.delete(`/api/reviews/${review.id}`);
	await page.goto(`/en/buildings/${review.buildingId}`);
	await expect(page.getByText(t('building.noReviews'))).toBeVisible();
	await expect(page.getByRole('article')).toHaveCount(0);
	await expect(page.getByText('/ 5')).toHaveCount(0);
	await expectAccessible(page);
});

test('a held review is shown only to its author', async ({ page, browser, baseURL }) => {
	await signUp(page.request, { verified: true });
	const review = await postReview(page.request, {
		building: newBuilding(),
		description: 'Write to anna@example.com',
	});

	await page.goto(`/en/reviews/${review.id}`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.yours'));
	await expect(page.getByText(t('review.heldTitle'))).toBeVisible();
	await expect(page.getByRole('article')).toContainText('anna@example.com');
	await expectAccessible(page);

	const stranger = await browser.newPage({ baseURL: baseURL ?? '' });
	const response = await stranger.goto(`/en/reviews/${review.id}`);
	expect(response?.status()).toBe(404);
	await expect(stranger.getByRole('heading', { level: 1 })).toHaveText(t('review.missingTitle'));
	await stranger.close();
});

test('a removed review says so to its author', async ({ page }) => {
	await signUp(page.request, { verified: true });
	const review = await postReview(page.request, { building: newBuilding() });
	removeAsModerator(review);
	await page.goto(`/en/reviews/${review.id}`);
	await expect(page.getByText(t('review.removedTitle'))).toBeVisible();
	await expectAccessible(page);
});

for (const [path, title] of [
	['buildings', 'building.missingTitle'],
	['reviews', 'review.missingTitle'],
] as const) {
	for (const id of [randomUUID(), 'nope']) {
		test(`/${path}/${id === 'nope' ? id : '<unknown id>'} is not found`, async ({ page }) => {
			const response = await page.goto(`/en/${path}/${id}`);
			expect(response?.status()).toBe(404);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(t(title));
			await expectAccessible(page);
		});
	}
}

test('says so when the backend is down', async ({ page }) => {
	const siteWithoutBackend = 'http://localhost:4331';
	const response = await page.goto(`${siteWithoutBackend}/pl/buildings/${randomUUID()}`);
	expect(response?.status()).toBe(500);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		useTranslations('pl')('serverError.title'),
	);
	await expectAccessible(page);
});
