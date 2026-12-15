import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = [
	{ path: '/', lang: 'pl' },
	{ path: '/en', lang: 'en' },
	{ path: '/uk', lang: 'uk' },
	{ path: '/be', lang: 'be' },
];

for (const { path, lang } of pages) {
	test(`${path} renders in ${lang}, with no console or accessibility errors`, async ({ page }) => {
		const errors: string[] = [];
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(message.text());
		});

		await page.goto(path);

		await expect(page.locator('html')).toHaveAttribute('lang', lang);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
		// CSP violations are reported as console errors.
		expect(errors).toEqual([]);
	});
}

test('sends the security headers', async ({ request }) => {
	const headers = (await request.get('/')).headers();
	expect(headers['content-security-policy']).toContain("default-src 'self'");
	expect(headers['content-security-policy']).not.toContain('unsafe-inline');
	expect(headers['x-frame-options']).toBe('DENY');
	expect(headers['x-content-type-options']).toBe('nosniff');
});

for (const path of ['/de', '/pl', '/en/nope']) {
	test(`${path} is not found`, async ({ request }) => {
		expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(404);
	});
}
