import { expect, test } from '@playwright/test';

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
