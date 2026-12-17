import { expect, test } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales } from '../src/i18n/locales.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';

for (const locale of locales) {
	test(`/${locale} renders, with no console or accessibility errors`, async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto(`/${locale}`);
		await expect(page.locator('html')).toHaveAttribute('lang', locale);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await expectAccessible(page);
		expect(errors).toEqual([]);
	});
}

for (const path of ['/en', '/en/login', '/en/check-email', '/en/delete-account', '/en/nope']) {
	test(`the footer of ${path} is at the bottom of the window or lower`, async ({ page }) => {
		await page.goto(path);
		const footer = await page.getByRole('contentinfo').boundingBox();
		const height = await page.evaluate(() => Math.max(innerHeight, document.body.scrollHeight));
		expect(Math.round((footer?.y ?? 0) + (footer?.height ?? 0))).toBe(Math.round(height));
	});
}

test('the language select keeps the page, and is right again after going back', async ({
	page,
}) => {
	const select = (locale: 'en' | 'uk') => page.getByLabel(useTranslations(locale)('site.language'));
	await page.goto('/en/registration');
	await select('en').selectOption('Українська');
	await expect(page).toHaveURL('/uk/registration');
	await expect(select('uk').locator('option:checked')).toHaveText('Українська');
	await page.goBack();
	await expect(page).toHaveURL('/en/registration');
	await expect(select('en').locator('option:checked')).toHaveText('English');
});

test('an address without a language leads to English', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL('/en');
	await page.goto('/login?return_url=/pl');
	await expect(page).toHaveURL('/en/login?return_url=/pl');
});

test('sends the security headers', async ({ request }) => {
	const headers = (await request.get('/en')).headers();
	expect(headers['content-security-policy']).toContain("default-src 'self'");
	expect(headers['content-security-policy']).not.toContain('unsafe-inline');
	expect(headers['x-frame-options']).toBe('DENY');
	expect(headers['x-content-type-options']).toBe('nosniff');
});

for (const path of ['/de', '/en/nope', '/pl/nope', '/nope.txt']) {
	test(`${path} is not found`, async ({ request }) => {
		expect((await request.get(path)).status()).toBe(404);
	});
}
