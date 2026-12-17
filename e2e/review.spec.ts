import { randomUUID } from 'node:crypto';

import { expect, type Page, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales } from '../src/i18n/locales.ts';
import {
	newBuilding,
	postReview,
	postReviewAsSomeoneElse,
	removeAsModerator,
	signUp,
	verificationLink,
} from './support/backend.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';

const t = useTranslations('en');
const createPath = (buildingId: string) => `/en/reviews/create?building=${buildingId}`;
const publish = (page: Page) => page.getByRole('button', { name: t('reviewForm.publish') }).click();

async function fillInMinimum(page: Page) {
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
}

async function someBuilding(baseURL: string | undefined) {
	return (await postReviewAsSomeoneElse(baseURL, { building: newBuilding() })).buildingId;
}

test('the form works in every language', async ({ page, baseURL }) => {
	const buildingId = await someBuilding(baseURL);
	await signUp(page.request, { verified: true });
	const errors = collectErrors(page);
	for (const locale of locales) {
		await page.goto(`/${locale}/reviews/create?building=${buildingId}`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(
			useTranslations(locale)('review.add'),
		);
		await page.locator('summary').nth(1).click();
		await page.locator('summary').nth(2).click();
		await expect(page.locator('details[open]')).toHaveCount(3);
		await expectAccessible(page);
	}
	expect(errors).toEqual([]);
});

test('lists what is missing and leads to it', async ({ page, baseURL }) => {
	await signUp(page.request, { verified: true });
	await page.goto(createPath(await someBuilding(baseURL)));
	await publish(page);

	const summary = page.getByRole('alert').filter({ hasText: t('reviewForm.checkForm') });
	await expect(summary).toBeFocused();
	await expect(summary.getByRole('listitem')).toHaveText([
		t('reviewForm.error.residentType'),
		t('reviewForm.error.livedFrom'),
		t('reviewForm.error.livedTo'),
		t('reviewForm.error.floor'),
		t('reviewForm.error.ratings'),
	]);
	await expectAccessible(page);

	await summary.getByRole('link', { name: t('reviewForm.error.floor') }).click();
	const floor = page.getByLabel(t('reviewForm.floor'));
	await expect(floor).toBeFocused();
	await expect(floor).toHaveAttribute('aria-invalid', 'true');
	await expect(floor).toHaveAccessibleDescription(new RegExp(t('reviewForm.error.floor')));
	await floor.fill('2');
	await expect(floor).toHaveAttribute('aria-invalid', 'false');
});

test('refuses impossible dates', async ({ page, baseURL }) => {
	await signUp(page.request, { verified: true });
	await page.goto(createPath(await someBuilding(baseURL)));
	for (const [name, month, year] of [
		[t('reviewForm.livedFrom'), '09', '2024'],
		[t('reviewForm.livedTo'), '03', '2023'],
	] as const) {
		const group = page.getByRole('group', { name });
		await group.getByLabel(t('reviewForm.month')).selectOption(month);
		await group.getByLabel(t('reviewForm.year')).selectOption(year);
	}
	await publish(page);
	await expect(page.getByRole('group', { name: t('reviewForm.livedTo') })).toContainText(
		t('reviewForm.error.livedToOrder'),
	);
});

test('closed sections show what was entered, and a rating can be removed', async ({
	page,
	baseURL,
}) => {
	await signUp(page.request, { verified: true });
	await page.goto(createPath(await someBuilding(baseURL)));
	await fillInMinimum(page);
	await expect(page.locator('summary').nth(0)).toContainText('Owner · 01.2020 – present · floor 3');
	await expect(page.locator('summary').nth(1)).toContainText('Rated: 1 of 11');

	await page
		.getByRole('button', { name: `${t('reviewForm.clearRating')}: ${t('rating.comfort')}` })
		.click();
	await expect(page.locator('summary').nth(1)).toContainText(t('reviewForm.noRatings'));
});

test('warns about contact details before publishing', async ({ page, baseURL }) => {
	await signUp(page.request, { verified: true });
	await page.goto(createPath(await someBuilding(baseURL)));
	await fillInMinimum(page);
	await page.getByRole('button', { name: t('reviewForm.next') }).click();
	const description = page.getByLabel(t('reviewForm.description'));
	await expect(page.getByText(t('reviewForm.contactWarning'))).toBeHidden();
	await description.fill('Call 501 234 567');
	await expect(page.getByText(t('reviewForm.contactWarning'))).toBeVisible();
	await publish(page);
	await expect(page.getByText(t('review.heldTitle'))).toBeVisible();
});

test('waits for a confirmed email without losing the answers', async ({ page, baseURL }) => {
	const { email } = await signUp(page.request);
	await page.goto(createPath(await someBuilding(baseURL)));
	await expect(page.getByText(t('reviewForm.unverifiedTitle'))).toBeVisible();
	await fillInMinimum(page);
	await publish(page);
	await expect(page.getByRole('alert')).toContainText(t('reviewForm.notPublishedYet'));
	await expectAccessible(page);

	const token = new URL(await verificationLink(page.request, email)).searchParams.get('token');
	await page.request.post('/api/auth/verify-email', { data: { token } });
	await page.getByRole('button', { name: t('verifyEmail.resend') }).click();
	await expect(page.getByText(t('verifyEmail.alreadyTitle'))).toBeVisible();
	await publish(page);
	await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
});

test('keeps the answers when publishing fails or the session ends', async ({ page, baseURL }) => {
	const { email, password } = await signUp(page.request, { verified: true });
	await page.goto(createPath(await someBuilding(baseURL)));
	await fillInMinimum(page);

	await page.route('/api/reviews', (route) => route.fulfill({ status: 502, body: 'oops' }));
	await publish(page);
	await expect(page.getByRole('alert')).toContainText(t('error.unknown'));
	await page.unroute('/api/reviews');

	await page.request.post('/api/auth/sign-out');
	await publish(page);
	await expect(page.getByRole('alert')).toContainText(t('reviewForm.signedOut'));

	await page.request.post('/api/auth/sign-in', { data: { email, password } });
	await publish(page);
	await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
});

test('a second review of the same building leads to the first one', async ({ page }) => {
	await signUp(page.request, { verified: true });
	const { id, buildingId } = await postReview(page.request, { building: newBuilding() });
	await page.goto(createPath(buildingId));
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('reviewForm.existsTitle'));
	await expectAccessible(page);
	await page.getByRole('link', { name: t('review.edit') }).click();
	await expect(page).toHaveURL(`/en/reviews/${id}/edit`);
	await expectAccessible(page);
});

test('asks to log in first, then comes back', async ({ page, baseURL }) => {
	const path = createPath(await someBuilding(baseURL));
	await page.goto(path);
	await expect(page).toHaveURL(`/en/login?${new URLSearchParams({ return_url: path })}`);
});

test('there is no form for an unknown building', async ({ page }) => {
	await signUp(page.request, { verified: true });
	for (const path of [createPath(randomUUID()), createPath('nope')]) {
		const response = await page.goto(path);
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('building.missingTitle'));
	}
});

test('only the author can edit a review, and not after it was removed', async ({
	page,
	baseURL,
}) => {
	const someoneElses = await postReviewAsSomeoneElse(baseURL, { building: newBuilding() });
	await signUp(page.request, { verified: true });
	const response = await page.goto(`/en/reviews/${someoneElses.id}/edit`);
	expect(response?.status()).toBe(404);
	await page.goto(`/en/reviews/${someoneElses.id}`);
	await expect(page.getByRole('link', { name: t('review.edit') })).toHaveCount(0);
	await expect(page.getByRole('button', { name: t('review.delete') })).toHaveCount(0);

	const mine = await postReview(page.request, { building: { id: someoneElses.buildingId } });
	removeAsModerator(mine);
	await page.goto(`/en/reviews/${mine.id}/edit`);
	await expect(page).toHaveURL(`/en/reviews/${mine.id}`);
	await expect(page.getByRole('link', { name: t('review.edit') })).toHaveCount(0);
	await expect(page.getByRole('button', { name: t('review.delete') })).toBeVisible();
});

test('deleting can be cancelled', async ({ page }) => {
	await signUp(page.request, { verified: true });
	const { id } = await postReview(page.request, { building: newBuilding() });
	await page.goto(`/en/reviews/${id}`);
	const remove = page.getByRole('button', { name: t('review.delete') });
	await remove.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expectAccessible(page);
	await page.getByRole('button', { name: t('reviewForm.cancel') }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(remove).toBeFocused();
	expect((await page.request.get(`/api/reviews/${id}`)).status()).toBe(200);
});

const leaveDialog = (page: Page) => page.getByRole('dialog', { name: t('reviewForm.leaveTitle') });
const languageSelect = (page: Page) => page.getByRole('combobox', { name: t('site.language') });
const stay = (page: Page) =>
	leaveDialog(page)
		.getByRole('button', { name: t('reviewForm.stayHere') })
		.click();
const leave = (page: Page) =>
	leaveDialog(page)
		.getByRole('button', { name: t('reviewForm.leave') })
		.click();

test.describe('leaving the form', () => {
	test('asks before the answers are lost', async ({ page, baseURL }) => {
		const path = createPath(await someBuilding(baseURL));
		await signUp(page.request, { verified: true });
		await page.goto(path);
		await fillInMinimum(page);

		await languageSelect(page).selectOption('Polski');
		await expect(leaveDialog(page)).toBeVisible();
		await expectAccessible(page);
		await stay(page);
		await expect(leaveDialog(page)).toBeHidden();
		await expect(page).toHaveURL(path);
		await expect(languageSelect(page).locator('option:checked')).toHaveText('English');
		await expect(page.locator('summary').nth(1)).toContainText('Rated: 1 of 11');

		const account = page.getByRole('banner').getByRole('link', { name: t('nav.account') });
		await account.click();
		await page.keyboard.press('Escape');
		await expect(leaveDialog(page)).toBeHidden();
		await expect(account).toBeFocused();
		await expect(page).toHaveURL(path);

		const browserWarnings: string[] = [];
		page.on('dialog', (warning) => {
			browserWarnings.push(warning.type());
			void warning.accept();
		});
		await languageSelect(page).selectOption('Polski');
		await leave(page);
		await expect(page).toHaveURL(path.replace('/en/', '/pl/'));
		expect(browserWarnings).toEqual([]);
	});

	test('the browser warns before the page is reloaded', async ({ page, baseURL }) => {
		await signUp(page.request, { verified: true });
		await page.goto(createPath(await someBuilding(baseURL)));
		await fillInMinimum(page);
		const warning = page.waitForEvent('dialog');
		const reload = page.reload();
		expect((await warning).type()).toBe('beforeunload');
		await (await warning).accept();
		await reload;
	});

	test('does not ask when nothing changed or the changes are saved', async ({ page }) => {
		await signUp(page.request, { verified: true });
		const { id } = await postReview(page.request, {
			building: newBuilding(),
			description: 'Quiet.\nWarm.',
		});
		const browserWarnings: string[] = [];
		page.on('dialog', (warning) => {
			browserWarnings.push(warning.type());
			void warning.accept();
		});
		await page.goto(`/en/reviews/${id}/edit`);
		const floor = page.getByLabel(t('reviewForm.floor'));
		const before = await floor.inputValue();
		await floor.fill('9');
		await floor.fill(before);
		await page.getByRole('link', { name: t('reviewForm.cancel') }).click();
		await expect(page).toHaveURL(`/en/reviews/${id}`);

		await page.goto(`/en/reviews/${id}/edit`);
		await floor.fill('9');
		await page.getByRole('link', { name: t('reviewForm.cancel') }).click();
		await expect(leaveDialog(page)).toBeVisible();
		await stay(page);
		await page.getByRole('button', { name: t('reviewForm.save') }).click();
		await expect(page).toHaveURL(`/en/reviews/${id}?published`);
		expect(browserWarnings).toEqual([]);
	});
});
