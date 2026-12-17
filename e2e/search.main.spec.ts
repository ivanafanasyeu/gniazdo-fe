import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { addressOf, newBuilding, postReviewAsSomeoneElse, signUp } from './support/backend.ts';
import { collectErrors } from './support/checks.ts';

const t = useTranslations('en');

test(
	'M3 find a new address, review it and see it on the building page',
	{ tag: '@main' },
	async ({ page, playwright, baseURL }) => {
		const other = await playwright.request.newContext({ baseURL: baseURL ?? '' });
		const { email, password } = await signUp(other, { verified: true });
		await other.dispose();
		const address = addressOf(newBuilding());
		const errors = collectErrors(page);

		await page.goto('/en');
		await page
			.getByRole('banner')
			.getByRole('link', { name: t('review.add') })
			.click();
		await page.getByLabel(t('field.email')).fill(email);
		await page.getByLabel(t('field.password'), { exact: true }).fill(password);
		await page.getByRole('button', { name: t('login.submit') }).click();

		await page.getByLabel(t('search.label')).pressSequentially(address);
		await page.getByRole('link', { name: address }).click();

		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.add'));
		await expect(page.getByText(`${address}, 00-000 Przykładowo`)).toBeVisible();
		await expect(page.getByText(t('reviewForm.firstReview'))).toBeVisible();
		await page.getByRole('radio', { name: t('review.owner') }).check();
		const movedIn = page.getByRole('group', { name: t('reviewForm.livedFrom') });
		await movedIn.getByLabel(t('reviewForm.month')).selectOption('01');
		await movedIn.getByLabel(t('reviewForm.year')).selectOption('2020');
		await page.getByLabel(t('reviewForm.stillHere')).check();
		await page.getByLabel(t('reviewForm.floor')).fill('3');
		await page.getByRole('button', { name: t('reviewForm.next') }).click();
		await page
			.getByRole('group', { name: t('rating.comfort'), exact: true })
			.getByRole('radio', { name: '4' })
			.check();
		await page.getByRole('button', { name: t('reviewForm.publish') }).click();

		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
		await page.getByRole('link', { name: t('review.seeAll') }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(address);
		await expect(page.getByText('1 review', { exact: true })).toBeVisible();
		expect(errors).toEqual([]);
	},
);

test(
	'M6 find a building and read its scores and reviews',
	{ tag: '@main' },
	async ({ page, baseURL }) => {
		const building = newBuilding();
		await postReviewAsSomeoneElse(baseURL, {
			building,
			description: 'Quiet and bright.',
			ratings: { noiseOutside: 5 },
		});
		const errors = collectErrors(page);

		await page.goto('/en');
		await page.getByLabel(t('search.label')).fill(`ul. ${addressOf(building)}`);
		await page.getByRole('button', { name: t('search.submit') }).click();
		const result = page.getByRole('listitem').filter({ hasText: addressOf(building) });
		await expect(result).toContainText('1 review');
		await result.getByRole('link').click();

		await expect(page.getByText('5.0 / 5')).toBeVisible();
		await expect(page.getByRole('article')).toContainText('Quiet and bright.');
		expect(errors).toEqual([]);
	},
);
