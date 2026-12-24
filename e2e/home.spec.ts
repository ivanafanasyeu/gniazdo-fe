import { useTranslations } from '../src/i18n/index.ts';
import { expect, test } from './support/mock.ts';

test('the footer is at the bottom of the window or lower', { tag: '@layout' }, async ({ page }) => {
	for (const path of ['/en', '/en/login', '/en/delete-account', '/en/nope']) {
		await page.goto(path);
		const footer = await page.getByRole('contentinfo').boundingBox();
		const height = await page.evaluate(() => Math.max(innerHeight, document.body.scrollHeight));
		expect(Math.round((footer?.y ?? 0) + (footer?.height ?? 0)), path).toBe(Math.round(height));
	}
});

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

test('unknown addresses are not found', async ({ request }) => {
	for (const path of ['/de', '/en/nope', '/pl/nope', '/nope.txt']) {
		expect((await request.get(path)).status(), path).toBe(404);
	}
});
