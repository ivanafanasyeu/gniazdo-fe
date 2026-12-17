import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales, localizePath } from '../src/i18n/locales.ts';
import { newEmail, PASSWORD, verificationLink } from './support/backend.ts';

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
