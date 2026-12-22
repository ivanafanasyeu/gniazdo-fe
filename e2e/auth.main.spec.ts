import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales, localizePath } from '../src/i18n/locales.ts';
import { newEmail, PASSWORD, resetLink, signUp, verificationLink } from './support/backend.ts';

for (const locale of locales) {
	const t = useTranslations(locale);

	test(
		`M1 sign up, confirm the email, log out and log in (${locale})`,
		{ tag: '@main' },
		async ({ page }) => {
			const email = newEmail();
			const logIn = page.getByRole('link', { name: t('nav.logIn'), exact: true });
			const account = page.getByRole('link', { name: t('nav.account'), exact: true });
			const logOut = page.getByRole('button', { name: t('nav.logOut') });

			await page.goto(localizePath('/', locale));
			await logIn.click();
			await page.getByRole('link', { name: t('login.toRegistration') }).click();

			await page.getByLabel(t('field.email')).fill(email);
			await page.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
			await page.getByRole('button', { name: t('registration.submit') }).click();

			await expect(page.getByRole('heading', { name: t('checkEmail.title') })).toBeVisible();
			await expect(page.getByText(email)).toBeVisible();

			await page.goto(await verificationLink(page.request, email));
			await expect(page.getByRole('heading', { name: t('verifyEmail.doneTitle') })).toBeVisible();
			await expect(page.locator('html')).toHaveAttribute('lang', locale);

			await account.click();
			await logOut.click();
			await logIn.click();
			await page.getByLabel(t('field.email')).fill(email);
			await page.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
			await page.getByRole('button', { name: t('login.submit') }).click();

			await expect(account).toBeVisible();
			const me = await (await page.request.get('/api/me')).json();
			expect(me).toMatchObject({ email, emailVerified: true, language: locale });
		},
	);
}

for (const locale of locales) {
	const t = useTranslations(locale);

	test(
		`M7 reset a forgotten password and log in with the new one (${locale})`,
		{ tag: '@main' },
		async ({ page, playwright, baseURL }) => {
			test.fixme(locale !== 'en', 'Waits for email links in the account’s language (G6)');
			const other = await playwright.request.newContext({ baseURL: baseURL ?? '' });
			const { email } = await signUp(other, { verified: true });
			const newPassword = 'quiet river under the bridge';

			await page.goto(localizePath('/login', locale));
			await page.getByRole('link', { name: t('login.forgot') }).click();
			await page.getByLabel(t('field.email')).fill(email);
			await page.getByRole('button', { name: t('forgotPassword.submit') }).click();
			await expect(
				page.getByRole('heading', { name: t('forgotPassword.sentTitle') }),
			).toBeVisible();

			await page.goto(await resetLink(page.request, email));
			await page.getByLabel(t('field.password'), { exact: true }).fill(newPassword);
			await page.getByRole('button', { name: t('resetPassword.submit') }).click();

			await expect(page).toHaveURL(localizePath('/login?reset', locale));
			await expect(page.getByText(t('login.passwordChanged'))).toBeVisible();
			expect((await other.get('/api/me')).status()).toBe(401);
			await other.dispose();

			await page.getByLabel(t('field.email')).fill(email);
			await page.getByLabel(t('field.password'), { exact: true }).fill(newPassword);
			await page.getByRole('button', { name: t('login.submit') }).click();
			await expect(page.getByRole('link', { name: t('nav.account'), exact: true })).toBeVisible();
		},
	);
}
