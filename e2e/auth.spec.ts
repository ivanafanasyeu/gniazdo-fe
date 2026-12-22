import { expect, type Page, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales, localizePath } from '../src/i18n/locales.ts';
import {
	mailCount,
	newEmail,
	PASSWORD,
	requestReset,
	resetLink,
	signUp,
	verificationLink,
} from './support/backend.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';

const t = useTranslations('en');
const field = (page: Page, name: 'field.email' | 'field.password') =>
	page.getByLabel(t(name), { exact: true });

async function fillIn(page: Page, email: string, password: string) {
	await field(page, 'field.email').fill(email);
	await field(page, 'field.password').fill(password);
}
const register = (page: Page) =>
	page.getByRole('button', { name: t('registration.submit') }).click();
const submitEmail = (page: Page) =>
	page.getByRole('button', { name: t('forgotPassword.submit') }).click();
const save = (page: Page) => page.getByRole('button', { name: t('resetPassword.submit') }).click();
const logIn = (page: Page) => page.getByRole('button', { name: t('login.submit') }).click();

for (const locale of locales) {
	for (const path of [
		'/registration',
		'/login',
		'/verify-email',
		'/forgot-password',
		'/reset-password',
	] as const) {
		test(`${localizePath(path, locale)} has no console or accessibility errors`, async ({
			page,
		}) => {
			const errors = collectErrors(page);
			await page.goto(localizePath(path, locale));
			await expect(page.locator('html')).toHaveAttribute('lang', locale);
			await expectAccessible(page);
			expect(errors).toEqual([]);
		});
	}
}

for (const path of ['/en/login', '/en/registration']) {
	test(`${path} has its form in the middle`, async ({ page }) => {
		await page.goto(path);
		const box = await page.locator('form').boundingBox();
		const width = await page.evaluate(() => document.documentElement.clientWidth);
		expect(box).not.toBeNull();
		if (box) expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(1);
	});
}

test('the password can be shown and hidden with the keyboard', async ({ page }) => {
	await page.goto('/en/login');
	const password = field(page, 'field.password');
	const show = page.getByRole('button', { name: t('field.showPassword') });
	await password.fill(PASSWORD);
	await password.press('Tab');
	await expect(show).toBeFocused();
	await page.keyboard.press('Space');
	await expect(password).toHaveAttribute('type', 'text');
	await expect(show).toHaveAttribute('aria-pressed', 'true');
	await expectAccessible(page);
	await page.keyboard.press('Space');
	await expect(password).toHaveAttribute('type', 'password');
});

test('the icon stays on top while the password field has the focus', async ({ page }) => {
	await page.goto('/en/login');
	await field(page, 'field.password').focus();
	await page.getByRole('button', { name: t('field.showPassword') }).click();
	await expect(field(page, 'field.password')).toHaveAttribute('type', 'text');
});

test.describe('registration', () => {
	test('shows what is wrong with the fields, and recovers', async ({ page }) => {
		await page.goto('/en/registration');
		await fillIn(page, 'anna@', 'short');
		await register(page);

		const email = field(page, 'field.email');
		await expect(email).toBeFocused();
		await expect(email).toHaveAccessibleDescription(t('error.email'));
		await expect(email).toHaveAttribute('aria-invalid', 'true');
		await expect(field(page, 'field.password')).toHaveAttribute('aria-invalid', 'true');
		await expectAccessible(page);

		await fillIn(page, newEmail(), PASSWORD);
		await register(page);
		await expect(page).toHaveURL('/en/check-email');
	});

	test('needs a password of at least 15 characters', async ({ page }) => {
		await page.goto('/en/registration');
		const password = field(page, 'field.password');
		await expect(password).toHaveAccessibleDescription(t('field.passwordHint'));

		await fillIn(page, newEmail(), 'x'.repeat(14));
		await register(page);
		await expect(password).toBeFocused();
		await expect(password).toHaveAccessibleDescription(t('error.newPassword'));

		await password.fill('river lamp moss');
		await register(page);
		await expect(page).toHaveURL('/en/check-email');
	});

	test('shows a field error only the backend can find', async ({ page }) => {
		await page.goto('/en/registration');
		await fillIn(page, 'anna@localhost', PASSWORD);
		await register(page);
		await expect(field(page, 'field.email')).toHaveAccessibleDescription(t('error.email'));
	});

	test('offers to log in when the email has an account', async ({ page, playwright, baseURL }) => {
		const other = await playwright.request.newContext({ baseURL: baseURL ?? '' });
		const { email } = await signUp(other);
		await other.dispose();

		await page.goto('/en/registration?return_url=/pl');
		await fillIn(page, email, PASSWORD);
		await register(page);

		const alert = page.getByRole('alert');
		await expect(alert).toContainText(t('registration.emailTaken'));
		await expectAccessible(page);
		await alert.getByRole('link').click();
		await expect(page).toHaveURL('/en/login?return_url=%2Fpl');
	});

	test('keeps the form when the backend is down', async ({ page }) => {
		await page.route('/api/auth/sign-up', (route) => route.fulfill({ status: 502, body: 'oops' }));
		const email = newEmail();
		await page.goto('/en/registration');
		await fillIn(page, email, PASSWORD);
		await register(page);
		await expect(page.getByRole('alert')).toContainText(t('error.unknown'));
		await expect(field(page, 'field.email')).toHaveValue(email);

		await page.unroute('/api/auth/sign-up');
		await register(page);
		await expect(page).toHaveURL('/en/check-email');
	});
});

test.describe('login', () => {
	test('says the same for a wrong password and an unknown email', async ({ page }) => {
		const { email } = await signUp(page.request);
		await page.request.post('/api/auth/sign-out');
		await page.goto('/en/login');
		for (const address of [email, newEmail()]) {
			await fillIn(page, address, 'wrong password');
			await logIn(page);
			await expect(page.getByRole('alert')).toHaveText(t('login.wrong'));
		}
		await expectAccessible(page);
	});

	test('goes back to where the visitor came from', async ({ page }) => {
		const { email } = await signUp(page.request);
		await page.request.post('/api/auth/sign-out');
		await page.goto('/en/login?return_url=/pl');
		await fillIn(page, email, PASSWORD);
		await logIn(page);
		await expect(page).toHaveURL('/pl');
	});

	test('never leaves the site', async ({ page }) => {
		const { email } = await signUp(page.request);
		await page.request.post('/api/auth/sign-out');
		await page.goto('/en/login?return_url=//evil.example');
		await fillIn(page, email, PASSWORD);
		await logIn(page);
		await expect(page).toHaveURL('/en');
	});

	test('a signed-in visitor has nothing to do here', async ({ page }) => {
		await signUp(page.request);
		for (const path of ['/en/login', '/en/registration', '/en/forgot-password']) {
			await page.goto(`${path}?return_url=/uk`);
			await expect(page).toHaveURL('/uk');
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

	test("the new password isn't put in the address", async ({ page }) => {
		await page.goto('/en/reset-password?token=anything');
		await field(page, 'field.password').fill(PASSWORD);
		await page.locator('form button[type=submit]').click();
		expect(page.url()).not.toContain('correct');
	});

	for (const path of ['/en/login', '/en/registration']) {
		test(`${path} doesn't put the password in the address`, async ({ page }) => {
			await page.goto(path);
			await fillIn(page, 'anna@example.com', PASSWORD);
			await page.locator('form button[type=submit]').click();
			expect(page.url()).not.toContain('correct');
		});
	}
});

test.describe('email confirmation', () => {
	test('can send the link again, and only the mailbox owner can use it', async ({ page }) => {
		const { email } = await signUp(page.request);
		await page.goto('/en/check-email');
		await expect(page.getByText(email)).toBeVisible();
		await page.getByRole('button', { name: t('verifyEmail.resend') }).click();
		await expect(page.getByRole('status')).toHaveText(t('verifyEmail.resent'));
		await expectAccessible(page);

		await page.goto(await verificationLink(page.request, email, 2));
		await expect(page.getByRole('heading', { name: t('verifyEmail.doneTitle') })).toBeVisible();
		await expectAccessible(page);
		await expect(page).toHaveURL('/en/verify-email');

		await page.reload();
		await expect(page.getByRole('heading', { name: t('verifyEmail.alreadyTitle') })).toBeVisible();
	});

	test('an unknown link can be replaced by a new one', async ({ page }) => {
		const { email } = await signUp(page.request);
		await page.goto('/verify-email?token=unknown');
		await expect(page.getByRole('heading', { name: t('verifyEmail.expiredTitle') })).toBeVisible();
		await page.getByRole('button', { name: t('verifyEmail.resend') }).click();
		await expect(page.getByRole('status')).toHaveText(t('verifyEmail.resent'));
		await verificationLink(page.request, email, 2);
	});

	test('works in a browser where nobody is signed in', async ({ page }) => {
		const { email } = await signUp(page.request);
		const link = await verificationLink(page.request, email);
		await page.request.post('/api/auth/sign-out');

		await page.goto(link);
		await expect(page.getByRole('heading', { name: t('verifyEmail.doneTitle') })).toBeVisible();

		await page.goto(link);
		await expect(page.getByRole('heading', { name: t('verifyEmail.expiredTitle') })).toBeVisible();
		await expect(
			page.locator('main').getByRole('link', { name: t('nav.logIn'), exact: true }),
		).toBeVisible();
	});

	test('"check your email" is only for someone with an unconfirmed address', async ({ page }) => {
		await page.goto('/en/check-email?return_url=/pl');
		await expect(page).toHaveURL('/en/login?return_url=%2Fpl');
		await signUp(page.request, { verified: true });
		await page.goto('/en/check-email?return_url=/pl');
		await expect(page).toHaveURL('/pl');
	});
});

test.describe('password reset', () => {
	const newPassword = 'quiet river under the bridge';

	test('answers the same whether or not the address has an account', async ({
		page,
		playwright,
		baseURL,
	}) => {
		const other = await playwright.request.newContext({ baseURL: baseURL ?? '' });
		const { email } = await signUp(other);
		await other.dispose();
		const unknown = newEmail();

		const answers = [];
		for (const address of [unknown, email]) {
			await page.goto('/en/forgot-password');
			await field(page, 'field.email').fill(address);
			await submitEmail(page);
			const sent = page.getByRole('heading', { name: t('forgotPassword.sentTitle') });
			await expect(sent).toBeFocused();
			await expectAccessible(page);
			answers.push(await page.locator('main').innerText());
		}
		expect(answers[0]).toBe(answers[1]);

		await resetLink(page.request, email);
		expect(await mailCount(page.request, unknown)).toBe(0);
	});

	test('checks the email address before sending', async ({ page }) => {
		await page.goto('/en/forgot-password');
		await field(page, 'field.email').fill('anna@');
		await submitEmail(page);
		await expect(field(page, 'field.email')).toBeFocused();
		await expect(field(page, 'field.email')).toHaveAccessibleDescription(t('error.email'));
	});

	test('needs a new password of at least 15 characters', async ({ page }) => {
		const { email } = await signUp(page.request, { verified: true });
		await requestReset(page.request, email);
		await page.goto(await resetLink(page.request, email));
		await expectAccessible(page);

		const password = field(page, 'field.password');
		await expect(password).toHaveAccessibleDescription(t('field.passwordHint'));
		await password.fill('x'.repeat(14));
		await save(page);
		await expect(password).toBeFocused();
		await expect(password).toHaveAccessibleDescription(t('error.newPassword'));

		await password.fill(newPassword);
		await save(page);
		await expect(page).toHaveURL('/en/login?reset');
	});

	test('logs out everywhere, and the old password no longer works', async ({ page }) => {
		const { email } = await signUp(page.request, { verified: true });
		await requestReset(page.request, email);
		await page.goto(await resetLink(page.request, email));
		await field(page, 'field.password').fill(newPassword);
		await save(page);
		await expect(page.getByText(t('login.passwordChanged'))).toBeVisible();
		await expectAccessible(page);
		expect((await page.request.get('/api/me')).status()).toBe(401);

		await page.goto('/en/login');
		await fillIn(page, email, PASSWORD);
		await logIn(page);
		await expect(page.getByRole('alert')).toHaveText(t('login.wrong'));
	});

	test('a used link no longer works, and leads to a new one', async ({ page }) => {
		const { email } = await signUp(page.request, { verified: true });
		await requestReset(page.request, email);
		const link = await resetLink(page.request, email);
		await page.goto(link);
		await field(page, 'field.password').fill(newPassword);
		await save(page);
		await expect(page).toHaveURL('/en/login?reset');

		await page.goto(link);
		await field(page, 'field.password').fill('another quiet river bridge');
		await save(page);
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

	test('keeps the password when the backend is down', async ({ page }) => {
		await page.route('/api/auth/reset-password', (route) =>
			route.fulfill({ status: 502, body: 'oops' }),
		);
		await page.goto('/en/reset-password?token=anything');
		await field(page, 'field.password').fill(newPassword);
		await save(page);
		await expect(page.getByRole('alert')).toContainText(t('error.unknown'));
		await expect(field(page, 'field.password')).toHaveValue(newPassword);
	});
});

test('pages of a signed-in visitor are never cached', async ({ page }) => {
	const anonymous = await page.request.get('/en');
	expect(anonymous.headers()['vary']).toContain('Cookie');
	await signUp(page.request);
	const response = await page.request.get('/en');
	expect(response.headers()['cache-control']).toBe('private, no-store');
});
