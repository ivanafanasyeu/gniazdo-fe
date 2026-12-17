import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Includes CSP violations: browsers report them as console errors. */
export function collectErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(error.message));
	return errors;
}

export async function expectAccessible(page: Page) {
	// Text that is still fading in has too little contrast.
	await expect
		.poll(() =>
			page.evaluate(() =>
				document
					.getAnimations()
					.filter(({ playState }) => playState === 'running')
					.map(({ effect }) => (effect as KeyframeEffect).target?.outerHTML.slice(0, 200)),
			),
		)
		.toEqual([]);
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow, 'no sideways scrolling').toBeLessThanOrEqual(0);
}
