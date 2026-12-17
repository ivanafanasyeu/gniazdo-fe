import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales } from '../src/i18n/locales.ts';
import { addressOf, newBuilding, postReviewAsSomeoneElse, signUp } from './support/backend.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';

const t = useTranslations('en');

test('the menu leads everywhere, in every language', async ({ page }) => {
	const errors = collectErrors(page);
	for (const locale of locales) {
		const translate = useTranslations(locale);
		await page.goto(`/${locale}`);
		const menu = page.getByRole('navigation', { name: translate('nav.main') });
		await menu.getByRole('link', { name: translate('nav.search') }).click();
		await expect(page).toHaveURL(`/${locale}/browse`);
		await expect(menu.getByRole('link', { name: translate('nav.search') })).toHaveAttribute(
			'aria-current',
			'page',
		);
		await expectAccessible(page);
		await menu.getByRole('link', { name: translate('review.add') }).click();
		await expect(page).toHaveURL(
			`/${locale}/login?return_url=${encodeURIComponent(`/${locale}/reviews/create`)}`,
		);
	}
	expect(errors).toEqual([]);
});

test('shows results while typing, and keeps them in the address', async ({ page, baseURL }) => {
	const building = newBuilding();
	const { buildingId } = await postReviewAsSomeoneElse(baseURL, { building });
	await page.goto('/en/browse');
	await page.getByLabel(t('search.label')).pressSequentially(addressOf(building).toLowerCase());
	await expect(page.getByRole('status')).toHaveText(`${t('search.found')}: 1`);
	await expectAccessible(page);
	await page.reload();
	await page.getByRole('link', { name: addressOf(building) }).click();
	await expect(page).toHaveURL(`/en/buildings/${buildingId}`);
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('searches after pressing Enter', async ({ page }) => {
		const address = addressOf(newBuilding());
		await page.goto('/en/browse');
		await page.getByLabel(t('search.label')).fill(address);
		await page.keyboard.press('Enter');
		await expect(page.getByRole('listitem').filter({ hasText: address })).toContainText(
			t('search.noReviews'),
		);
	});
});

test('a building without reviews offers to add the first one', async ({ page }) => {
	const building = newBuilding();
	await page.goto(`/en/browse?q=${addressOf(building)}`);
	const result = page.getByRole('listitem').filter({ hasText: addressOf(building) });
	await expect(result).toContainText(t('search.noReviews'));
	await expectAccessible(page);
	await result.getByRole('link', { name: t('search.addFirst') }).click();
	await expect(page).toHaveURL(/\/en\/login\?return_url=/);
	const returnUrl = new URL(page.url()).searchParams.get('return_url');
	expect(returnUrl).toContain(`externalId=${building.externalId}`);
	expect(returnUrl).not.toContain('Przyk');
});

for (const [query, message] of [
	['Nieznana 5', 'search.none'],
	['Awaria 5', 'search.unavailable'],
	['ab', 'search.tooShort'],
] as const) {
	test(`"${query}" explains why there are no results`, async ({ page }) => {
		const response = await page.goto(`/en/browse?q=${query}`);
		expect(response?.status()).toBe(200);
		await expect(page.getByRole('status')).toHaveText(t(message));
		await expectAccessible(page);
	});
}

test('the language can be changed without losing the search', async ({ page }) => {
	const address = addressOf(newBuilding());
	await page.goto(`/en/browse?q=${address}`);
	await page.getByLabel(t('site.language')).selectOption('Polski');
	await expect(page).toHaveURL(/\/pl\/browse\?q=/);
	await expect(page.getByRole('listitem').filter({ hasText: address })).toBeVisible();
});

const reviewLink = ({ externalId, location }: ReturnType<typeof newBuilding>) =>
	`/en/reviews/create?${new URLSearchParams({
		source: 'osm',
		externalId,
		lat: `${location.lat}`,
		lng: `${location.lng}`,
	})}`;

test.describe('choosing the building to review', () => {
	test.beforeEach(({ page }) => signUp(page.request, { verified: true }));

	test('starts with the search, and the choice can be changed', async ({ page }) => {
		await page.goto('/en/reviews/create');
		await expect(page.getByText(t('reviewForm.findBuilding'))).toBeVisible();
		await expectAccessible(page);
		await page.goto(reviewLink(newBuilding()));
		await expectAccessible(page);
		await page.getByRole('link', { name: t('reviewForm.changeBuilding') }).click();
		await expect(page).toHaveURL('/en/reviews/create');
	});

	test('a new address someone has just reviewed is no longer new', async ({ page, baseURL }) => {
		const building = newBuilding();
		const { buildingId } = await postReviewAsSomeoneElse(baseURL, { building });
		await page.goto(reviewLink(building));
		await expect(page).toHaveURL(`/en/reviews/create?building=${buildingId}`);
		await expect(page.getByText(t('reviewForm.firstReview'))).toHaveCount(0);
	});

	test('an address that does not exist is refused', async ({ page }) => {
		const building = newBuilding();
		for (const path of [
			reviewLink({ ...building, externalId: 'W999999999' }),
			'/en/reviews/create?source=osm&externalId=nope',
		]) {
			const response = await page.goto(path);
			expect(response?.status()).toBe(404);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('building.missingTitle'));
		}
	});

	test('says so when addresses cannot be checked', async ({ page }) => {
		const outage = { lat: 51, lng: 99 };
		const response = await page.goto(reviewLink({ ...newBuilding(), location: outage }));
		expect(response?.status()).toBe(503);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('search.unavailable'));
	});
});
