import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { deletionLink, newBuilding, postReview, signUp } from './support/backend.ts';
import { expectAccessible } from './support/checks.ts';

const t = useTranslations('en');

test('M5 delete the account with its reviews', { tag: '@main' }, async ({ page }) => {
	const { email, password } = await signUp(page.request, { verified: true });
	const review = await postReview(page.request, { building: newBuilding() });

	await page.goto('/en');
	await page.getByRole('link', { name: t('nav.account'), exact: true }).click();
	await page.getByRole('button', { name: t('deleteAccount.open') }).click();
	const dialog = page.getByRole('dialog', { name: t('deleteAccount.dialogTitle') });
	await expect(dialog).toContainText(t('deleteAccount.linkText'));
	await expectAccessible(page);
	await dialog.getByLabel(t('field.password'), { exact: true }).fill(password);
	await dialog.getByRole('button', { name: t('deleteAccount.sendLink') }).click();
	await expect(page.getByRole('heading', { name: t('deleteAccount.sentTitle') })).toBeFocused();
	await expectAccessible(page);

	const link = await deletionLink(page.request, email);
	await page.goto(link);
	await expect(page.getByRole('heading', { name: t('deleteAccount.confirmTitle') })).toBeVisible();
	await expectAccessible(page);
	// Mail scanners open links, so opening it must change nothing.
	await page.waitForLoadState('networkidle');
	expect((await page.request.get('/api/me')).status()).toBe(200);

	await page.getByRole('button', { name: t('deleteAccount.submit') }).click();
	await expect(page.getByRole('heading', { name: t('deleteAccount.doneTitle') })).toBeVisible();
	await expect(page.getByRole('link', { name: t('nav.logIn'), exact: true })).toBeVisible();
	await expectAccessible(page);

	expect((await page.request.get(`/api/reviews/${review.id}`)).status()).toBe(404);
	const signIn = await page.request.post('/api/auth/sign-in', { data: { email, password } });
	expect(signIn.status()).toBe(401);

	await page.goto(link);
	await page.getByRole('button', { name: t('deleteAccount.submit') }).click();
	await expect(page.getByRole('heading', { name: t('deleteAccount.expiredTitle') })).toBeFocused();
	await expect(page).toHaveURL('/en/delete-account');
});
