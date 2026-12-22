import { expect, type Page, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales, localizePath } from '../src/i18n/locales.ts';
import {
	deletionLink,
	newBuilding,
	postReview,
	requestReset,
	resetLink,
	signUp,
} from './support/backend.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';

const t = useTranslations('en');
const paths = ['/account', '/account/devices', '/account/reviews'] as const;

async function askToDelete(page: Page, password: string, submit: 'sendLink' | 'submit') {
	await page.goto('/en/account');
	await page.getByRole('button', { name: t('deleteAccount.open') }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel(t('field.password'), { exact: true }).fill(password);
	await dialog.getByRole('button', { name: t(`deleteAccount.${submit}`) }).click();
}

for (const locale of locales) {
	test(`the account pages have no console or accessibility errors (${locale})`, async ({
		page,
	}) => {
		await signUp(page.request, { verified: true });
		await postReview(page.request, { building: newBuilding() });
		const errors = collectErrors(page);
		for (const path of paths) {
			await page.goto(localizePath(path, locale));
			await expect(page.locator('html')).toHaveAttribute('lang', locale);
			await expect(page.getByRole('main').locator('[aria-current=page]')).toHaveAttribute(
				'href',
				localizePath(path, locale),
			);
			await expectAccessible(page);
		}
		expect(errors).toEqual([]);
	});
}

test('the account pages ask a signed-out visitor to log in, then come back', async ({ page }) => {
	for (const path of paths) {
		await page.goto(`/en${path}`);
		await expect(page).toHaveURL(`/en/login?return_url=${encodeURIComponent(`/en${path}`)}`);
	}
});

test('an unconfirmed address can get a new link', async ({ page }) => {
	const { email } = await signUp(page.request);
	await page.goto('/en/account');
	await expect(page.getByText(email)).toBeVisible();
	await expect(page.getByText(t('account.unconfirmedText'))).toBeVisible();
	await page.getByRole('button', { name: t('verifyEmail.resend') }).click();
	await expect(page.getByRole('status')).toHaveText(t('verifyEmail.resent'));
	await expectAccessible(page);
});

test('emails come in the language chosen at the top of the page', async ({ page }) => {
	const { email } = await signUp(page.request, { verified: true });
	await page.goto('/en/account');
	await expect(page.getByText(`${t('account.emailLanguage')}: English`)).toBeVisible();

	await page.getByLabel(t('site.language')).selectOption('Polski');
	await expect(page).toHaveURL('/pl/account');
	const pl = useTranslations('pl');
	await expect(page.getByText(`${pl('account.emailLanguage')}: Polski`)).toBeVisible();
	await expectAccessible(page);

	await requestReset(page.request, email);
	expect(new URL(await resetLink(page.request, email)).pathname).toBe('/pl/reset-password');
});

test.describe('devices', () => {
	test('one other device can be logged out, or all of them', async ({
		page,
		playwright,
		baseURL,
	}) => {
		const { email, password } = await signUp(page.request);
		const other = await playwright.request.newContext({
			baseURL: baseURL ?? '',
			userAgent: 'Mozilla/5.0 (Windows NT 10.0; rv:146.0) Gecko/20100101 Firefox/146.0',
		});
		await other.post('/api/auth/sign-in', { data: { email, password } });

		await page.goto('/en/account/devices');
		const devices = page.locator('main').getByRole('listitem');
		await expect(devices).toHaveCount(2);
		await expect(devices.filter({ hasText: t('devices.current') })).toHaveCount(1);

		await page.getByRole('button', { name: `${t('devices.logOut')}: Firefox, Windows` }).click();
		await expect(devices).toHaveCount(1);
		expect((await other.get('/api/me')).status()).toBe(401);
		await other.dispose();

		await page.getByRole('button', { name: t('devices.logOutEverywhere') }).click();
		await expect(page).toHaveURL('/en');
		expect((await page.request.get('/api/me')).status()).toBe(401);
	});

	test('says when logging out failed', async ({ page }) => {
		await signUp(page.request);
		await page.goto('/en/account/devices');
		await page.route('/api/auth/sessions/*', (route) => route.fulfill({ status: 502, body: '' }));
		await page.getByRole('button', { name: t('devices.logOutEverywhere') }).click();
		await expect(page.getByRole('alert')).toHaveText(t('error.actionFailed'));
		await expectAccessible(page);
	});
});

test.describe('my reviews', () => {
	test('keeps the buttons beside the address, whatever the length of the text', async ({
		page,
	}) => {
		await signUp(page.request, { verified: true });
		await postReview(page.request, { building: newBuilding() });
		await postReview(page.request, {
			building: newBuilding(),
			description: 'anna@example.com, +48 600 700 800',
		});
		await page.goto('/uk/account/reviews');
		const rows = page.getByRole('main').getByRole('listitem');
		await expect(rows).toHaveCount(2);
		const lefts = new Set<number>();
		for (const row of await rows.all()) {
			const text = await row.getByRole('heading').boundingBox();
			const edit = await row.getByRole('link').last().boundingBox();
			if (!text || !edit) throw new Error('Not visible');
			expect(edit.x).toBeGreaterThanOrEqual(text.x + text.width);
			lefts.add(Math.round(edit.x));
		}
		expect(lefts.size).toBe(1);
	});

	test('shows why a review is held, and deletes it', async ({ page }) => {
		await signUp(page.request, { verified: true });
		const { id, building } = await postReview(page.request, {
			building: newBuilding(),
			description: 'Write to anna@example.com',
		});
		await page.goto('/en/account/reviews');
		await expect(page.getByRole('link', { name: building.address, exact: true })).toHaveAttribute(
			'href',
			`/en/reviews/${id}`,
		);
		await expect(page.getByText(t('reviews.heldEmail'))).toBeVisible();
		await expect(
			page.getByRole('link', { name: `${t('review.fix')}: ${building.address}` }),
		).toHaveAttribute('href', `/en/reviews/${id}/edit`);

		const open = page.getByRole('button', { name: `${t('review.delete')}: ${building.address}` });
		await open.click();
		const dialog = page.getByRole('dialog', { name: t('review.deleteTitle') });
		await expect(dialog).toContainText(building.address);
		await expectAccessible(page);
		await dialog.getByRole('button', { name: t('reviewForm.cancel') }).click();
		await expect(dialog).toBeHidden();
		await expect(open).toBeFocused();

		await open.click();
		await dialog.getByRole('button', { name: t('review.deleteConfirm') }).click();
		await expect(page.getByRole('heading', { name: t('reviews.emptyTitle') })).toBeVisible();
		await expect(
			page.getByRole('main').getByRole('link', { name: t('review.add') }),
		).toHaveAttribute('href', '/en/reviews/create');
		await expectAccessible(page);
	});
});

test.describe('account deletion', () => {
	test('needs the right password', async ({ page }) => {
		await signUp(page.request, { verified: true });
		await askToDelete(page, 'wrong password', 'sendLink');
		await expect(page.getByRole('alert')).toHaveText(t('error.wrongPassword'));
		await expectAccessible(page);
		expect((await page.request.get('/api/me')).status()).toBe(200);
	});

	test('is immediate, and says so, when the address was never confirmed', async ({ page }) => {
		const { password } = await signUp(page.request);
		await page.goto('/en/account');
		await page.getByRole('button', { name: t('deleteAccount.open') }).click();
		await expect(page.getByRole('dialog')).toContainText(t('deleteAccount.atOnceText'));
		await askToDelete(page, password, 'submit');
		await expect(page.getByRole('heading', { name: t('deleteAccount.doneTitle') })).toBeVisible();
		expect((await page.request.get('/api/me')).status()).toBe(401);
	});

	test('can be confirmed in a browser where nobody is signed in', async ({ page }) => {
		const { email, password } = await signUp(page.request, { verified: true });
		await page.request.delete('/api/me', { data: { password } });
		const link = await deletionLink(page.request, email);
		await page.request.post('/api/auth/sign-out');

		await page.goto(link);
		await page.getByLabel(t('site.language')).selectOption('Polski');
		const pl = useTranslations('pl');
		await page.route('/api/me/confirm-deletion', (route) => route.abort());
		await page.getByRole('button', { name: pl('deleteAccount.submit') }).click();
		await expect(page.getByRole('alert')).toHaveText(pl('error.actionFailed'));
		await page.unroute('/api/me/confirm-deletion');
		await page.getByRole('button', { name: pl('deleteAccount.submit') }).click();
		await expect(page.getByRole('heading', { name: pl('deleteAccount.doneTitle') })).toBeVisible();
	});

	for (const locale of locales) {
		test(`the page without a link has no accessibility errors (${locale})`, async ({ page }) => {
			await page.goto(localizePath('/delete-account', locale));
			const name = useTranslations(locale)('deleteAccount.expiredTitle');
			await expect(page.getByRole('heading', { name })).toBeVisible();
			await expectAccessible(page);
		});
	}
});
