import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { newBuilding, postReview, postReviewAsSomeoneElse, signUp } from './support/backend.ts';
import { collectErrors } from './support/checks.ts';

const t = useTranslations('en');

test(
	'M2 review a known building and see it on the building page',
	{ tag: '@main' },
	async ({ page, playwright, baseURL }) => {
		const { buildingId } = await postReviewAsSomeoneElse(baseURL, { building: newBuilding() });
		const other = await playwright.request.newContext({ baseURL: baseURL ?? '' });
		const { email, password } = await signUp(other, { verified: true });
		await other.dispose();
		const errors = collectErrors(page);

		await page.goto(`/en/buildings/${buildingId}`);
		await page
			.getByRole('main')
			.getByRole('link', { name: t('review.add') })
			.click();
		await page.getByLabel(t('field.email')).fill(email);
		await page.getByLabel(t('field.password'), { exact: true }).fill(password);
		await page.getByRole('button', { name: t('login.submit') }).click();

		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.add'));
		await page.getByRole('radio', { name: t('review.tenant') }).check();
		const movedIn = page.getByRole('group', { name: t('reviewForm.livedFrom') });
		await movedIn.getByLabel(t('reviewForm.month')).selectOption('September');
		await movedIn.getByLabel(t('reviewForm.year')).selectOption('2022');
		await page.getByLabel(t('reviewForm.stillHere')).check();
		await page.getByLabel(t('reviewForm.floor')).fill('0');
		await page.getByRole('checkbox', { name: t('side.s') }).check();
		await page.getByRole('button', { name: t('reviewForm.next') }).click();

		const rate = (name: string, value: string) =>
			page.getByRole('group', { name, exact: true }).getByRole('radio', { name: value }).check();
		await rate(t('rating.temperature'), '5');
		await rate(t('rating.parking'), '1');
		await page.getByRole('button', { name: t('reviewForm.next') }).click();

		await page.getByLabel(t('reviewForm.description')).fill('Warm.\nNo parking in the evening.');
		await page.getByRole('button', { name: t('reviewForm.publish') }).click();

		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
		await page.getByRole('link', { name: t('review.seeAll') }).click();

		await expect(page.getByText('2 reviews')).toBeVisible();
		const review = page.getByRole('article').first();
		await expect(review).toContainText('Tenant');
		await expect(review).toContainText('09.2022 – present · floor 0 · south');
		await expect(review).toContainText('No parking in the evening.');
		await expect(review).toContainText('5/5');
		await expect(review).toContainText('1/5');
		expect(errors).toEqual([]);
	},
);

test(
	'M4 edit a held review so it is published, and delete a review',
	{ tag: '@main' },
	async ({ page }) => {
		await signUp(page.request, { verified: true });
		const { id, buildingId } = await postReview(page.request, {
			building: newBuilding(),
			residentType: 'owner',
			livedFrom: '2019-04',
			livedTo: '2024-01',
			floor: 7,
			position: ['n', 'e'],
			description: 'Quiet. Write to anna@example.com',
			ratings: { noiseOutside: 5, payments: 2 },
		});
		const errors = collectErrors(page);

		await page.goto(`/en/reviews/${id}`);
		await page.getByRole('link', { name: t('review.fix') }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('reviewForm.editTitle'));
		await page.getByLabel(t('reviewForm.description')).fill('Quiet.');
		await page.getByRole('button', { name: t('reviewForm.save') }).click();

		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
		const review = page.getByRole('article');
		await expect(review).toContainText('Owner');
		await expect(review).toContainText('04.2019 – 01.2024 · floor 7 · north, east');
		await expect(review).toContainText('Quiet.');
		await expect(review).toContainText('2/5');

		await page.getByRole('button', { name: t('review.delete') }).click();
		await page
			.getByRole('dialog')
			.getByRole('button', { name: t('review.deleteConfirm') })
			.click();
		await expect(page).toHaveURL(`/en/buildings/${buildingId}`);
		await expect(page.getByText(t('building.noReviews'))).toBeVisible();
		expect(errors).toEqual([]);
	},
);
