import type { Page } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { expectAccessible } from './support/checks.ts';
import { EMAIL, failure, meIs, PASSWORD, signIn, user } from './support/data.ts';
import { expect, test } from './support/mock.ts';

const t = useTranslations('en');
const newPassword = 'quiet river under the bridge';
const field = (page: Page, name: 'field.email' | 'field.password') =>
	page.getByLabel(t(name), { exact: true });

async function fillIn(page: Page, email: string, password: string) {
	await field(page, 'field.email').fill(email);
	await field(page, 'field.password').fill(password);
}
const button = (page: Page, name: Parameters<typeof t>[0]) =>
	page.getByRole('button', { name: t(name) }).click();

test('the login and registration forms are in the middle', { tag: '@layout' }, async ({ page }) => {
	for (const path of ['/en/login', '/en/registration']) {
		await page.goto(path);
		const box = await page.locator('form').boundingBox();
		const width = await page.evaluate(() => document.documentElement.clientWidth);
		expect(box, path).not.toBeNull();
		if (box) expect(Math.abs(box.x + box.width / 2 - width / 2), path).toBeLessThanOrEqual(1);
	}
});

test('the password can be shown and hidden, also with the keyboard', async ({ page }) => {
	await page.goto('/en/login');
	const password = field(page, 'field.password');
	const show = page.getByRole('button', { name: t('field.showPassword') });
	await password.fill(PASSWORD);
	await password.press('Tab');
	await expect(show).toBeFocused();
	await page.keyboard.press('Space');
	await expect(password).toHaveAttribute('type', 'text');
	await expect(show).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Space');
	await expect(password).toHaveAttribute('type', 'password');

	await password.focus();
	await show.click();
	await expect(password).toHaveAttribute('type', 'text');
});

test.describe('registration', () => {
	const signsUp = { after: [meIs(user({ emailVerified: false }))] };

	test('shows what is wrong with the fields, and recovers', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-up', 201, user(), signsUp);
		await page.goto('/en/registration');
		await fillIn(page, 'anna@', 'short');
		await button(page, 'registration.submit');

		const email = field(page, 'field.email');
		await expect(email).toBeFocused();
		await expect(email).toHaveAccessibleDescription(t('error.email'));
		await expect(email).toHaveAttribute('aria-invalid', 'true');
		await expect(field(page, 'field.password')).toHaveAttribute('aria-invalid', 'true');
		await expectAccessible(page);

		await fillIn(page, EMAIL, PASSWORD);
		await button(page, 'registration.submit');
		await expect(page).toHaveURL('/en/check-email');
		expect(await api.sent('POST', '/api/auth/sign-up')).toEqual({
			email: EMAIL,
			password: PASSWORD,
			language: 'en',
		});
	});

	test('needs a password of at least 15 characters', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-up', 201, user(), signsUp);
		await page.goto('/en/registration');
		const password = field(page, 'field.password');
		await expect(password).toHaveAccessibleDescription(t('field.passwordHint'));

		await fillIn(page, EMAIL, 'x'.repeat(14));
		await button(page, 'registration.submit');
		await expect(password).toBeFocused();
		await expect(password).toHaveAccessibleDescription(t('error.newPassword'));

		await password.fill('river lamp moss');
		await button(page, 'registration.submit');
		await expect(page).toHaveURL('/en/check-email');
	});

	test('shows a field error only the backend can find', async ({ page, api }) => {
		const refused = failure(400, 'VALIDATION_FAILED', ['email']);
		await api.answer('POST', '/api/auth/sign-up', 400, refused);
		await page.goto('/en/registration');
		await fillIn(page, 'anna@localhost', PASSWORD);
		await button(page, 'registration.submit');
		await expect(field(page, 'field.email')).toHaveAccessibleDescription(t('error.email'));
	});

	test('offers to log in when the email has an account', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-up', 409, failure(409, 'EMAIL_TAKEN'));
		await page.goto('/en/registration?return_url=/pl');
		await fillIn(page, EMAIL, PASSWORD);
		await button(page, 'registration.submit');

		const alert = page.getByRole('alert');
		await expect(alert).toContainText(t('registration.emailTaken'));
		await expectAccessible(page);
		await alert.getByRole('link').click();
		await expect(page).toHaveURL('/en/login?return_url=%2Fpl');
	});

	test('keeps the form when the backend is down', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-up', 201, user(), signsUp);
		await api.broken('POST', '/api/auth/sign-up', { times: 1 });
		await page.goto('/en/registration');
		await fillIn(page, EMAIL, PASSWORD);
		await button(page, 'registration.submit');
		await expect(page.getByRole('alert')).toContainText(t('error.unknown'));
		await expect(field(page, 'field.email')).toHaveValue(EMAIL);

		await button(page, 'registration.submit');
		await expect(page).toHaveURL('/en/check-email');
	});

	test('refuses a leaked password', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-up', 201, user(), signsUp);
		const leaked = failure(400, 'PASSWORD_TOO_COMMON', ['password']);
		await api.answer('POST', '/api/auth/sign-up', 400, leaked, { times: 1 });
		await page.goto('/en/registration');
		await fillIn(page, EMAIL, 'Correct Horse Battery Staple');
		await button(page, 'registration.submit');
		const password = field(page, 'field.password');
		await expect(password).toBeFocused();
		await expect(password).toHaveAccessibleDescription(t('error.commonPassword'));
		await expectAccessible(page);

		await password.fill('short');
		await button(page, 'registration.submit');
		await expect(password).toHaveAccessibleDescription(t('error.newPassword'));
		await expect(page.getByText(t('error.commonPassword'))).toBeHidden();

		await password.fill(newPassword);
		await button(page, 'registration.submit');
		await expect(page).toHaveURL('/en/check-email');
	});
});

test('the forms say to wait after too many tries', async ({ page, api }) => {
	const limited = failure(429, 'TOO_MANY_REQUESTS');
	await api.answer('POST', '/api/auth/sign-in', 429, limited);
	await api.answer('POST', '/api/auth/sign-up', 429, limited);
	await api.answer('POST', '/api/auth/forgot-password', 429, limited);
	await api.answer('POST', '/api/auth/reset-password', 429, limited);
	for (const [path, submit] of [
		['/en/login', 'login.submit'],
		['/en/registration', 'registration.submit'],
		['/en/forgot-password', 'forgotPassword.submit'],
		['/en/reset-password?token=t1', 'resetPassword.submit'],
	] as const) {
		await page.goto(path);
		const email = field(page, 'field.email');
		const password = field(page, 'field.password');
		if (await email.isVisible()) await email.fill(EMAIL);
		if (await password.isVisible()) await password.fill(newPassword);
		await button(page, submit);
		await expect(page.getByRole('alert'), path).toHaveText(t('error.tooMany'));
		await expectAccessible(page);
	}
});

const signsIn = (me = user()) => ({ after: [meIs(me)] });

test.describe('login', () => {
	test('says when the email or password is wrong', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-in', 401, failure(401, 'INVALID_CREDENTIALS'));
		await page.goto('/en/login');
		await fillIn(page, EMAIL, 'wrong password');
		await button(page, 'login.submit');
		await expect(page.getByRole('alert')).toHaveText(t('login.wrong'));
		await expectAccessible(page);
		expect(await api.sent('POST', '/api/auth/sign-in')).toEqual({
			email: EMAIL,
			password: 'wrong password',
		});
	});

	test('goes back to where the visitor came from', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-in', 200, user(), signsIn());
		await page.goto('/en/login?return_url=/pl');
		await fillIn(page, EMAIL, PASSWORD);
		await button(page, 'login.submit');
		await expect(page).toHaveURL('/pl');
	});

	test('never leaves the site', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-in', 200, user(), signsIn());
		await page.goto('/en/login?return_url=//evil.example');
		await fillIn(page, EMAIL, PASSWORD);
		await button(page, 'login.submit');
		await expect(page).toHaveURL('/en');
	});

	test('a signed-in visitor has nothing to do here', async ({ page, api }) => {
		await signIn(api);
		for (const path of ['/en/login', '/en/registration', '/en/forgot-password']) {
			await page.goto(`${path}?return_url=/uk`);
			await expect(page, path).toHaveURL('/uk');
		}
	});

	test('keeps the return address when the language changes', async ({ page }) => {
		await page.goto('/en/login?return_url=/buildings/1');
		await page.getByLabel(t('site.language')).selectOption('Polski');
		await expect(page).toHaveURL('/pl/login?return_url=%2Fbuildings%2F1');
	});
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('the language can still be changed', async ({ page }) => {
		await page.goto('/en/login');
		await page.getByRole('link', { name: 'Polski' }).click();
		await expect(page).toHaveURL('/pl/login');
	});

	test('a password is never put in the address', async ({ page }) => {
		for (const path of ['/en/login', '/en/registration']) {
			await page.goto(path);
			await fillIn(page, EMAIL, PASSWORD);
			await page.locator('form button[type=submit]').click();
			expect(page.url(), path).not.toContain('correct');
		}
		await page.goto('/en/reset-password?token=anything');
		await field(page, 'field.password').fill(PASSWORD);
		await page.locator('form button[type=submit]').click();
		expect(page.url()).not.toContain('correct');
	});
});

test.describe('email confirmation', () => {
	test('"check your email" can send the link again', async ({ page, api }) => {
		await signIn(api, { emailVerified: false });
		await api.answer('POST', '/api/auth/verify-email/resend', 204);
		await page.goto('/en/check-email');
		await expect(page.getByText(EMAIL)).toBeVisible();
		await button(page, 'verifyEmail.resend');
		await expect(page.getByRole('status')).toHaveText(t('verifyEmail.resent'));
		await expectAccessible(page);
	});

	test('says to wait when the link was sent too many times', async ({ page, api }) => {
		await signIn(api, { emailVerified: false });
		const limited = failure(429, 'TOO_MANY_REQUESTS');
		await api.answer('POST', '/api/auth/verify-email/resend', 429, limited);
		await page.goto('/en/check-email');
		await button(page, 'verifyEmail.resend');
		await expect(page.getByRole('status')).toHaveText(t('error.tooMany'));
	});

	test('the link confirms the address', async ({ page, api }) => {
		await signIn(api, { emailVerified: false });
		await api.answer('POST', '/api/auth/verify-email', 204, undefined, {
			after: [meIs(user())],
		});
		await page.goto('/en/verify-email?token=t1');
		await expect(page.getByRole('heading', { name: t('verifyEmail.doneTitle') })).toBeVisible();
		await expectAccessible(page);
		await expect(page).toHaveURL('/en/verify-email');
		expect(await api.sent('POST', '/api/auth/verify-email')).toEqual({ token: 't1' });

		await page.reload();
		await expect(page.getByRole('heading', { name: t('verifyEmail.alreadyTitle') })).toBeVisible();
	});

	test('too many tries do not mean that the link expired', async ({ page, api }) => {
		await signIn(api, { emailVerified: false });
		const limited = failure(429, 'TOO_MANY_REQUESTS');
		await api.answer('POST', '/api/auth/verify-email', 429, limited);
		await page.goto('/en/verify-email?token=t1');
		await expect(page.getByRole('heading', { name: t('verifyEmail.failedTitle') })).toBeVisible();
		await expect(page).toHaveURL('/en/verify-email?token=t1');
	});

	test('an expired link can be replaced by a new one', async ({ page, api }) => {
		await signIn(api, { emailVerified: false });
		await api.answer('POST', '/api/auth/verify-email', 400, failure(400, 'INVALID_TOKEN'));
		await api.answer('POST', '/api/auth/verify-email/resend', 204);
		await page.goto('/en/verify-email?token=used');
		await expect(page.getByRole('heading', { name: t('verifyEmail.expiredTitle') })).toBeVisible();
		await button(page, 'verifyEmail.resend');
		await expect(page.getByRole('status')).toHaveText(t('verifyEmail.resent'));
	});

	test('an expired link asks a signed-out visitor to log in', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/verify-email', 400, failure(400, 'INVALID_TOKEN'));
		await page.goto('/en/verify-email?token=used');
		await expect(page.getByRole('heading', { name: t('verifyEmail.expiredTitle') })).toBeVisible();
		await expect(
			page.locator('main').getByRole('link', { name: t('nav.logIn'), exact: true }),
		).toBeVisible();
	});

	test('"check your email" is only for someone with an unconfirmed address', async ({
		page,
		api,
	}) => {
		await page.goto('/en/check-email?return_url=/pl');
		await expect(page).toHaveURL('/en/login?return_url=%2Fpl');
		await signIn(api);
		await page.goto('/en/check-email?return_url=/pl');
		await expect(page).toHaveURL('/pl');
	});
});

test.describe('password reset', () => {
	test('checks the address, then says a link was sent', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/forgot-password', 204);
		await page.goto('/en/forgot-password');
		await field(page, 'field.email').fill('anna@');
		await button(page, 'forgotPassword.submit');
		await expect(field(page, 'field.email')).toBeFocused();
		await expect(field(page, 'field.email')).toHaveAccessibleDescription(t('error.email'));

		await field(page, 'field.email').fill(EMAIL);
		await button(page, 'forgotPassword.submit');
		await expect(page.getByRole('heading', { name: t('forgotPassword.sentTitle') })).toBeFocused();
		await expectAccessible(page);
		expect(await api.sent('POST', '/api/auth/forgot-password')).toEqual({ email: EMAIL });
	});

	test('needs a new password of at least 15 characters, then asks to log in', async ({
		page,
		api,
	}) => {
		await api.answer('POST', '/api/auth/reset-password', 204);
		await page.goto('/en/reset-password?token=t1');
		await expectAccessible(page);

		const password = field(page, 'field.password');
		await expect(password).toHaveAccessibleDescription(t('field.passwordHint'));
		await password.fill('x'.repeat(14));
		await button(page, 'resetPassword.submit');
		await expect(password).toBeFocused();
		await expect(password).toHaveAccessibleDescription(t('error.newPassword'));

		await password.fill(newPassword);
		await button(page, 'resetPassword.submit');
		await expect(page).toHaveURL('/en/login?reset');
		await expect(page.getByText(t('login.passwordChanged'))).toBeVisible();
		await expectAccessible(page);
		expect(await api.sent('POST', '/api/auth/reset-password')).toEqual({
			token: 't1',
			password: newPassword,
		});
	});

	test('refuses a leaked password, and the link still works', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/reset-password', 204);
		const leaked = failure(400, 'PASSWORD_TOO_COMMON', ['password']);
		await api.answer('POST', '/api/auth/reset-password', 400, leaked, { times: 1 });
		await page.goto('/en/reset-password?token=t1');
		const password = field(page, 'field.password');
		await password.fill('correcthorsebatterystaple');
		await button(page, 'resetPassword.submit');
		await expect(password).toBeFocused();
		await expect(password).toHaveAccessibleDescription(t('error.commonPassword'));

		await password.fill(newPassword);
		await button(page, 'resetPassword.submit');
		await expect(page).toHaveURL('/en/login?reset');
	});

	test('an expired link leads to a new one', async ({ page, api }) => {
		await api.answer('POST', '/api/auth/reset-password', 400, failure(400, 'INVALID_TOKEN'));
		await page.goto('/en/reset-password?token=used');
		await field(page, 'field.password').fill(newPassword);
		await button(page, 'resetPassword.submit');
		const expired = page.getByRole('heading', { name: t('resetPassword.expiredTitle') });
		await expect(expired).toBeFocused();
		await expect(page).toHaveURL('/en/reset-password');
		await expectAccessible(page);

		await page.getByRole('link', { name: t('resetPassword.newLink') }).click();
		await expect(page).toHaveURL('/en/forgot-password');
	});

	test('without a link there is nothing to reset', async ({ page }) => {
		await page.goto('/en/reset-password');
		await expect(
			page.getByRole('heading', { name: t('resetPassword.expiredTitle') }),
		).toBeVisible();
		await expect(field(page, 'field.password')).toBeHidden();
	});

	test('keeps the password when the backend is down', async ({ page, api }) => {
		await api.broken('POST', '/api/auth/reset-password');
		await page.goto('/en/reset-password?token=t1');
		await field(page, 'field.password').fill(newPassword);
		await button(page, 'resetPassword.submit');
		await expect(page.getByRole('alert')).toContainText(t('error.unknown'));
		await expect(field(page, 'field.password')).toHaveValue(newPassword);
	});
});

test('pages of a signed-in visitor are never cached', async ({
	page,
	api,
	playwright,
	baseURL,
}) => {
	const anonymous = await playwright.request.newContext({ baseURL: baseURL ?? '' });
	expect((await anonymous.get('/en')).headers()['vary']).toContain('Cookie');
	await anonymous.dispose();
	await signIn(api);
	const response = await page.request.get('/en');
	expect(response.headers()['cache-control']).toBe('private, no-store');
});
