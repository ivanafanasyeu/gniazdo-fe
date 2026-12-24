import { useTranslations } from '../src/i18n/index.ts';
import { expectAccessible } from './support/checks.ts';
import { failure, PASSWORD, signedOut, signIn } from './support/data.ts';
import { expect, reply, test } from './support/mock.ts';

const t = useTranslations('en');

test('M5 delete the account', { tag: '@main' }, async ({ page, api }) => {
	await signIn(api);
	await api.answer('DELETE', '/api/me', 200, { outcome: 'link-sent' });
	const used = reply('POST', '/api/me/confirm-deletion', 400, failure(400, 'INVALID_TOKEN'));
	await api.answer('POST', '/api/me/confirm-deletion', 204, undefined, {
		times: 1,
		after: [signedOut(), used],
	});

	await page.goto('/en');
	await page.getByRole('link', { name: t('nav.account'), exact: true }).click();
	await page.getByRole('button', { name: t('deleteAccount.open') }).click();
	const dialog = page.getByRole('dialog', { name: t('deleteAccount.dialogTitle') });
	await expect(dialog).toContainText(t('deleteAccount.linkText'));
	await expectAccessible(page);
	await dialog.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
	await dialog.getByRole('button', { name: t('deleteAccount.sendLink') }).click();
	await expect(page.getByRole('heading', { name: t('deleteAccount.sentTitle') })).toBeFocused();
	expect(await api.sent('DELETE', '/api/me')).toEqual({ password: PASSWORD });

	await page.goto('/en/delete-account?token=t1');
	await expect(page.getByRole('heading', { name: t('deleteAccount.confirmTitle') })).toBeVisible();
	await expectAccessible(page);
	// Mail scanners open links, so opening it must change nothing.
	await page.waitForLoadState('networkidle');
	expect(await api.requests('POST', '/api/me/confirm-deletion')).toEqual([]);

	await page.getByRole('button', { name: t('deleteAccount.submit') }).click();
	await expect(page.getByRole('heading', { name: t('deleteAccount.doneTitle') })).toBeVisible();
	await expect(page.getByRole('link', { name: t('nav.logIn'), exact: true })).toBeVisible();

	await page.goto('/en/delete-account?token=t1');
	await page.getByRole('button', { name: t('deleteAccount.submit') }).click();
	await expect(page.getByRole('heading', { name: t('deleteAccount.expiredTitle') })).toBeFocused();
});
