import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import type { components } from '../src/lib/api/schema.d.ts';
import { expectAccessible } from './support/checks.ts';
import { building, EMAIL, failure, meIs, review, signedOut, signIn } from './support/data.ts';
import { expect, reply, test } from './support/mock.ts';

const t = useTranslations('en');
const pl = useTranslations('pl');

const session = (fields: Partial<components['schemas']['Session']> = {}) => ({
	id: randomUUID(),
	createdAt: '2026-12-01T10:00:00.000Z',
	lastActiveAt: '2026-12-01T10:00:00.000Z',
	expiresAt: '2027-01-01T10:00:00.000Z',
	current: false,
	...fields,
});

async function askToDelete(page: Page, password: string, submit: 'sendLink' | 'submit') {
	await page.goto('/en/account');
	await page.getByRole('button', { name: t('deleteAccount.open') }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel(t('field.password'), { exact: true }).fill(password);
	await dialog.getByRole('button', { name: t(`deleteAccount.${submit}`) }).click();
}

test('the account pages ask a signed-out visitor to log in, then come back', async ({ page }) => {
	for (const path of ['/en/account', '/en/account/devices', '/en/account/reviews']) {
		await page.goto(path);
		await expect(page).toHaveURL(`/en/login?return_url=${encodeURIComponent(path)}`);
	}
});

test('an unconfirmed address can get a new link', async ({ page, api }) => {
	await signIn(api, { emailVerified: false });
	await api.answer('POST', '/api/auth/verify-email/resend', 204);
	await page.goto('/en/account');
	await expect(page.getByText(EMAIL)).toBeVisible();
	await expect(page.getByText(t('account.unconfirmedText'))).toBeVisible();
	await page.getByRole('button', { name: t('verifyEmail.resend') }).click();
	await expect(page.getByRole('status')).toHaveText(t('verifyEmail.resent'));
});

test('emails come in the language chosen at the top of the page', async ({ page, api }) => {
	const me = await signIn(api);
	await api.answer(
		'PATCH',
		'/api/me',
		200,
		{ ...me, language: 'pl' },
		{
			after: [meIs({ ...me, language: 'pl' })],
		},
	);
	await page.goto('/en/account');
	await expect(page.getByText(`${t('account.emailLanguage')}: English`)).toBeVisible();

	await page.getByLabel(t('site.language')).selectOption('Polski');
	await expect(page).toHaveURL('/pl/account');
	await expect(page.getByText(`${pl('account.emailLanguage')}: Polski`)).toBeVisible();
	expect(await api.sent('PATCH', '/api/me')).toEqual({ language: 'pl' });
});

test.describe('devices', () => {
	test('one other device can be logged out, or all of them', async ({ page, api }) => {
		await signIn(api);
		const current = session({ current: true });
		const firefox = session({
			userAgent: 'Mozilla/5.0 (Windows NT 10.0; rv:146.0) Gecko/20100101 Firefox/146.0',
		});
		await api.answer('GET', '/api/auth/sessions', 200, [current, firefox]);
		await api.answer('DELETE', '/api/auth/sessions/{id}', 204, undefined, {
			path: { id: firefox.id },
			after: [reply('GET', '/api/auth/sessions', 200, [current])],
		});
		await api.answer('POST', '/api/auth/sessions/sign-out-everywhere', 204, undefined, {
			after: [signedOut()],
		});

		await page.goto('/en/account/devices');
		const devices = page.locator('main').getByRole('listitem');
		await expect(devices).toHaveCount(2);
		await expect(devices.filter({ hasText: t('devices.current') })).toHaveCount(1);

		await page.getByRole('button', { name: `${t('devices.logOut')}: Firefox, Windows` }).click();
		await expect(devices).toHaveCount(1);

		await page.getByRole('button', { name: t('devices.logOutEverywhere') }).click();
		await expect(page).toHaveURL('/en');
		await expect(page.getByRole('link', { name: t('nav.logIn'), exact: true })).toBeVisible();
	});

	test('says when logging out failed', async ({ page, api }) => {
		await signIn(api);
		await api.answer('GET', '/api/auth/sessions', 200, [session({ current: true })]);
		await api.broken('POST', '/api/auth/sessions/sign-out-everywhere');
		await page.goto('/en/account/devices');
		await page.getByRole('button', { name: t('devices.logOutEverywhere') }).click();
		await expect(page.getByRole('alert')).toHaveText(t('error.actionFailed'));
		await expectAccessible(page);
	});
});

test.describe('my reviews', () => {
	test(
		'keeps the buttons beside the address, whatever the length of the text',
		{ tag: '@layout' },
		async ({ page, api }) => {
			await signIn(api);
			const short = review(building(), { isMine: true });
			const long = review(building({ address: 'Długa nazwa ulicy w Przykładowie 123/45' }), {
				isMine: true,
				status: 'held',
				holdReasons: ['email', 'phone'],
			});
			await api.answer('GET', '/api/me/reviews', 200, [short, long]);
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
		},
	);

	test('explains that a review was removed and what to do', async ({ page, api }) => {
		await signIn(api);
		const removed = review(building(), { isMine: true, status: 'removed' });
		await api.answer('GET', '/api/me/reviews', 200, [removed]);
		await page.goto('/en/account/reviews');
		await expect(page.getByText(t('reviews.removed'))).toBeVisible();
		await expect(page.getByRole('link', { name: new RegExp(t('review.edit')) })).toHaveCount(0);
		await expect(
			page.getByRole('button', { name: `${t('review.delete')}: ${removed.building.address}` }),
		).toBeVisible();
	});

	test('shows why a review is held, and deletes it', async ({ page, api }) => {
		await signIn(api);
		const held = review(building(), { isMine: true, status: 'held', holdReasons: ['email'] });
		const { address } = held.building;
		await api.answer('GET', '/api/me/reviews', 200, [held]);
		await api.answer('DELETE', '/api/reviews/{id}', 204, undefined, {
			path: { id: held.id },
			after: [reply('GET', '/api/me/reviews', 200, [])],
		});
		await page.goto('/en/account/reviews');
		await expect(page.getByRole('link', { name: address, exact: true })).toHaveAttribute(
			'href',
			`/en/reviews/${held.id}`,
		);
		await expect(page.getByText(t('reviews.heldEmail'))).toBeVisible();
		await expect(
			page.getByRole('link', { name: `${t('review.fix')}: ${address}` }),
		).toHaveAttribute('href', `/en/reviews/${held.id}/edit`);

		const open = page.getByRole('button', { name: `${t('review.delete')}: ${address}` });
		await open.click();
		const dialog = page.getByRole('dialog', { name: t('review.deleteTitle') });
		await expect(dialog).toContainText(address);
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
	test('needs the right password', async ({ page, api }) => {
		await signIn(api);
		await api.answer('DELETE', '/api/me', 403, failure(403, 'INVALID_PASSWORD'));
		await askToDelete(page, 'wrong password', 'sendLink');
		await expect(page.getByRole('alert')).toHaveText(t('error.wrongPassword'));
		await expectAccessible(page);
	});

	test('says to wait after too many tries', async ({ page, api }) => {
		await signIn(api);
		const limited = failure(429, 'TOO_MANY_REQUESTS');
		await api.answer('DELETE', '/api/me', 429, limited);
		await askToDelete(page, 'correct horse battery', 'sendLink');
		await expect(page.getByRole('alert')).toHaveText(t('error.tooMany'));

		await api.answer('POST', '/api/me/confirm-deletion', 429, limited);
		await page.goto('/en/delete-account?token=t1');
		await page.getByRole('button', { name: t('deleteAccount.submit') }).click();
		await expect(page.getByRole('alert')).toHaveText(t('error.actionFailed'));
		await expect(page).toHaveURL('/en/delete-account?token=t1');
	});

	test('is immediate, and says so, when the address was never confirmed', async ({ page, api }) => {
		await signIn(api, { emailVerified: false });
		await api.answer('DELETE', '/api/me', 200, { outcome: 'deleted' }, { after: [signedOut()] });
		await page.goto('/en/account');
		await page.getByRole('button', { name: t('deleteAccount.open') }).click();
		await expect(page.getByRole('dialog')).toContainText(t('deleteAccount.atOnceText'));
		await askToDelete(page, 'correct horse battery', 'submit');
		await expect(page.getByRole('heading', { name: t('deleteAccount.doneTitle') })).toBeVisible();
	});

	test('can be confirmed in a browser where nobody is signed in', async ({ page, api }) => {
		await api.answer('POST', '/api/me/confirm-deletion', 204);
		await api.broken('POST', '/api/me/confirm-deletion', { times: 1 });
		await page.goto('/en/delete-account?token=t1');
		await page.getByLabel(t('site.language')).selectOption('Polski');
		await page.getByRole('button', { name: pl('deleteAccount.submit') }).click();
		await expect(page.getByRole('alert')).toHaveText(pl('error.actionFailed'));
		await page.getByRole('button', { name: pl('deleteAccount.submit') }).click();
		await expect(page.getByRole('heading', { name: pl('deleteAccount.doneTitle') })).toBeVisible();
		expect(await api.sent('POST', '/api/me/confirm-deletion')).toEqual({ token: 't1' });
	});

	test('an expired link says so', async ({ page, api }) => {
		await api.answer('POST', '/api/me/confirm-deletion', 400, failure(400, 'INVALID_TOKEN'));
		await page.goto('/en/delete-account?token=used');
		await page.getByRole('button', { name: t('deleteAccount.submit') }).click();
		await expect(
			page.getByRole('heading', { name: t('deleteAccount.expiredTitle') }),
		).toBeFocused();
		await expect(page).toHaveURL('/en/delete-account');
	});
});
