import { randomUUID } from 'node:crypto';

import type { Locator, Page } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { locales } from '../src/i18n/locales.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';
import { building, failure, type Review, review, showBuilding, signIn } from './support/data.ts';
import { expect, type MockApi, test } from './support/mock.ts';

const t = useTranslations('en');
const REPORTS = '/api/reviews/{id}/reports';

async function showReview(api: MockApi, fields: Partial<Review> = {}) {
	const shown = review(building(), fields);
	await api.answer('GET', '/api/reviews/{id}', 200, shown, { path: { id: shown.id } });
	return shown;
}

const reportButton = (scope: Page | Locator) =>
	scope.getByRole('button', { name: t('report.open'), exact: true });
const send = (page: Page) => page.getByRole('button', { name: t('report.submit') }).click();
const thanks = (page: Page) => page.getByRole('heading', { name: t('report.doneTitle') });

async function openDialog(page: Page, id: string) {
	await page.goto(`/en/reviews/${id}`);
	await reportButton(page).click();
	return page.getByRole('dialog', { name: t('report.title') });
}

async function fillIn(dialog: Locator, reason: 'fake' | 'other' = 'fake') {
	await dialog.getByRole('radio', { name: t(`report.${reason}`) }).check();
	await dialog.getByRole('checkbox', { name: t('report.goodFaith') }).check();
}

test('a signed-out visitor reports a review and leaves an email', async ({ page, api }) => {
	const { id } = await showReview(api);
	await api.answer('POST', REPORTS, 202, { id: randomUUID() }, { path: { id } });
	const errors = collectErrors(page);
	const dialog = await openDialog(page, id);
	await expect(dialog).toContainText(t('report.intro'));
	await expectAccessible(page);

	await fillIn(dialog);
	await dialog
		.getByRole('textbox', { name: t('report.details') })
		.fill(' The building has no lift. ');
	await dialog.getByLabel(t('field.email')).fill('jan@example.com');
	await send(page);
	await expect(thanks(page)).toBeFocused();
	await expect(dialog).toContainText(t('report.emailed'));
	await expectAccessible(page);
	expect(await api.sent('POST', REPORTS)).toEqual({
		reason: 'fake',
		details: 'The building has no lift.',
		email: 'jan@example.com',
		language: 'en',
		goodFaith: true,
	});

	await dialog.getByRole('button', { name: t('map.close') }).click();
	await expect(dialog).toBeHidden();
	await expect(reportButton(page)).toBeFocused();
	expect(errors).toEqual([]);
});

test('without an email there is no word about a confirmation', async ({ page, api }) => {
	const { id } = await showReview(api);
	await api.answer('POST', REPORTS, 202, { id: randomUUID() });
	await page.goto(`/pl/reviews/${id}`);
	const pl = useTranslations('pl');
	await page.getByRole('button', { name: pl('report.open'), exact: true }).click();
	await page.getByRole('radio', { name: pl('report.spam') }).check();
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: pl('report.submit') }).click();
	await expect(page.getByRole('heading', { name: pl('report.doneTitle') })).toBeVisible();
	await expect(page.getByText(pl('report.emailed'))).toBeHidden();
	expect(await api.sent('POST', REPORTS)).toEqual({
		reason: 'spam',
		language: 'pl',
		goodFaith: true,
	});
});

test('a signed-in visitor is not asked for an email', async ({ page, api }) => {
	await signIn(api);
	const { id } = await showReview(api);
	await api.answer('POST', REPORTS, 202, { id: randomUUID() });
	const dialog = await openDialog(page, id);
	await expect(dialog.getByLabel(t('field.email'))).toHaveCount(0);
	await fillIn(dialog);
	await send(page);
	await expect(thanks(page)).toBeVisible();
	await expect(dialog).toContainText(t('report.emailed'));
	expect(await api.sent('POST', REPORTS)).toEqual({
		reason: 'fake',
		language: 'en',
		goodFaith: true,
	});
});

test('says what is missing before anything is sent', async ({ page, api }) => {
	const { id } = await showReview(api);
	const dialog = await openDialog(page, id);
	await send(page);
	await expect(dialog.getByText(t('report.error.reason'))).toBeVisible();
	await expect(dialog.getByText(t('report.error.goodFaith'))).toBeVisible();
	await expect(dialog.getByText(t('report.error.details'))).toBeHidden();
	await expect(dialog.getByRole('radio').first()).toBeFocused();
	await expectAccessible(page);

	await fillIn(dialog, 'other');
	const details = dialog.getByRole('textbox', { name: t('report.details') });
	for (const text of ['  ', 'x'.repeat(2001)]) {
		await details.fill(text);
		await send(page);
		await expect(details).toBeFocused();
		await expect(details).toHaveAccessibleDescription(t('report.error.details'));
	}
	await details.fill('x');
	await dialog.getByLabel(t('field.email')).fill('jan');
	await send(page);
	await expect(dialog.getByText(t('error.email'))).toBeVisible();
	await expect(dialog.getByText(t('report.error.details'))).toBeHidden();
	expect(await api.requests('POST', REPORTS)).toEqual([]);
});

test('shows which field the backend refused', async ({ page, api }) => {
	const { id } = await showReview(api);
	await api.answer('POST', REPORTS, 400, failure(400, 'VALIDATION_FAILED', ['email']));
	const dialog = await openDialog(page, id);
	await fillIn(dialog);
	await dialog.getByLabel(t('field.email')).fill('jan@localhost');
	await send(page);
	await expect(dialog.getByLabel(t('field.email'))).toBeFocused();
	await expect(dialog.getByText(t('error.email'))).toBeVisible();
});

test('explains why a report was not taken, and keeps the answers', async ({ page, api }) => {
	await signIn(api);
	const { id } = await showReview(api);
	const dialog = await openDialog(page, id);
	await fillIn(dialog);
	const alert = page.getByRole('alert');
	for (const [status, code, text] of [
		[403, 'OWN_REVIEW', 'report.own'],
		[404, 'REVIEW_NOT_FOUND', 'report.gone'],
		[429, 'TOO_MANY_REQUESTS', 'error.tooMany'],
		[409, 'REPORT_EXISTS', 'report.exists'],
	] as const) {
		await api.answer('POST', REPORTS, status, failure(status, code));
		await send(page);
		await expect(alert).toHaveText(t(text));
	}
	await expect(alert).not.toHaveAttribute('data-variant', 'danger');
	await expectAccessible(page);
	await api.broken('POST', REPORTS);
	await send(page);
	await expect(alert).toHaveText(t('error.unknown'));
	await expect(dialog.getByRole('radio', { name: t('report.fake') })).toBeChecked();
});

test('each review on the building page can be reported, except your own', async ({ page, api }) => {
	await signIn(api);
	const place = building();
	const mine = review(place, { isMine: true, description: 'Mine' });
	const first = review(place, { description: 'First' });
	const second = review(place, { description: 'Second' });
	const shown = await showBuilding(api, [mine, first], { id: place.id });
	const path = { id: shown.id };
	await api.answer(
		'GET',
		'/api/buildings/{id}/reviews',
		200,
		{ items: [mine, first], nextCursor: 'c1' },
		{ path },
	);
	await api.answer(
		'GET',
		'/api/buildings/{id}/reviews',
		200,
		{ items: [second], nextCursor: null },
		{ path, query: { cursor: 'c1' } },
	);
	await api.answer('POST', REPORTS, 202, { id: randomUUID() });
	await page.goto(`/en/buildings/${shown.id}`);
	const card = (text: string) => page.getByRole('article').filter({ hasText: text });
	await expect(reportButton(card('Mine'))).toHaveCount(0);

	const dialog = page.getByRole('dialog');
	await reportButton(card('First')).click();
	await send(page);
	await expect(dialog.getByText(t('report.error.reason'))).toBeVisible();
	await fillIn(dialog);
	await send(page);
	await expect(thanks(page)).toBeVisible();
	await page.keyboard.press('Escape');

	await page.getByRole('link', { name: t('building.moreReviews') }).click();
	await reportButton(card('Second')).click();
	await expect(thanks(page)).toBeHidden();
	await expect(dialog.getByText(t('report.error.reason'))).toBeHidden();
	await expect(dialog.getByRole('radio', { name: t('report.fake') })).not.toBeChecked();
	await fillIn(dialog);
	await send(page);
	await expect(thanks(page)).toBeVisible();
	const calls = await api.requests('POST', REPORTS);
	expect(calls.map((call) => call.path)).toEqual(
		[first, second].map(({ id }) => `/api/reviews/${id}/reports`),
	);
});

test('your own review has no report button', async ({ page, api }) => {
	await signIn(api);
	const { id } = await showReview(api, { isMine: true });
	await page.goto(`/en/reviews/${id}`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.yours'));
	await expect(reportButton(page)).toHaveCount(0);
});

test('the dialog reads well in every language', { tag: '@layout' }, async ({ page, api }) => {
	const { id } = await showReview(api);
	for (const locale of locales) {
		const translate = useTranslations(locale);
		await page.goto(`/${locale}/reviews/${id}`);
		await page.getByRole('button', { name: translate('report.open'), exact: true }).click();
		const dialog = page.getByRole('dialog', { name: translate('report.title') });
		await expect(dialog).toBeVisible();
		await expectAccessible(page);
		const overflow = await dialog.evaluate((item) => item.scrollWidth - item.clientWidth);
		expect(overflow, locale).toBeLessThanOrEqual(0);
	}
});
