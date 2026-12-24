import { useTranslations } from '../src/i18n/index.ts';
import { EMAIL, meIs, PASSWORD, signedOut, user } from './support/data.ts';
import { expect, test } from './support/mock.ts';

const t = useTranslations('en');

test(
	'M1 sign up, confirm the email, log out and log in',
	{ tag: '@main' },
	async ({ page, api }) => {
		const unconfirmed = user({ emailVerified: false });
		const confirmed = { ...unconfirmed, emailVerified: true };
		await api.answer('POST', '/api/auth/sign-up', 201, unconfirmed, { after: [meIs(unconfirmed)] });
		await api.answer('POST', '/api/auth/verify-email', 204, undefined, {
			after: [meIs(confirmed)],
		});
		await api.answer('POST', '/api/auth/sign-out', 204, undefined, { after: [signedOut()] });
		await api.answer('POST', '/api/auth/sign-in', 200, confirmed, { after: [meIs(confirmed)] });
		const logIn = page.getByRole('link', { name: t('nav.logIn'), exact: true });
		const account = page.getByRole('link', { name: t('nav.account'), exact: true });

		await page.goto('/en');
		await logIn.click();
		await page.getByRole('link', { name: t('login.toRegistration') }).click();
		await page.getByLabel(t('field.email')).fill(EMAIL);
		await page.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: t('registration.submit') }).click();

		await expect(page.getByRole('heading', { name: t('checkEmail.title') })).toBeVisible();
		await expect(page.getByText(EMAIL)).toBeVisible();

		await page.goto('/en/verify-email?token=t1');
		await expect(page.getByRole('heading', { name: t('verifyEmail.doneTitle') })).toBeVisible();

		await account.click();
		await page.getByRole('button', { name: t('nav.logOut') }).click();
		await logIn.click();
		await page.getByLabel(t('field.email')).fill(EMAIL);
		await page.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: t('login.submit') }).click();
		await expect(account).toBeVisible();
	},
);

test(
	'M7 reset a forgotten password and log in with the new one',
	{ tag: '@main' },
	async ({ page, api }) => {
		const newPassword = 'quiet river under the bridge';
		await api.answer('POST', '/api/auth/forgot-password', 204);
		await api.answer('POST', '/api/auth/reset-password', 204);
		await api.answer('POST', '/api/auth/sign-in', 200, user(), { after: [meIs(user())] });

		await page.goto('/en/login');
		await page.getByRole('link', { name: t('login.forgot') }).click();
		await page.getByLabel(t('field.email')).fill(EMAIL);
		await page.getByRole('button', { name: t('forgotPassword.submit') }).click();
		await expect(page.getByRole('heading', { name: t('forgotPassword.sentTitle') })).toBeVisible();

		await page.goto('/en/reset-password?token=t1');
		await page.getByLabel(t('field.password'), { exact: true }).fill(newPassword);
		await page.getByRole('button', { name: t('resetPassword.submit') }).click();
		await expect(page).toHaveURL('/en/login?reset');
		await expect(page.getByText(t('login.passwordChanged'))).toBeVisible();

		await page.getByLabel(t('field.email')).fill(EMAIL);
		await page.getByLabel(t('field.password'), { exact: true }).fill(newPassword);
		await page.getByRole('button', { name: t('login.submit') }).click();
		await expect(page.getByRole('link', { name: t('nav.account'), exact: true })).toBeVisible();
		expect(await api.sent('POST', '/api/auth/sign-in')).toEqual({
			email: EMAIL,
			password: newPassword,
		});
	},
);
