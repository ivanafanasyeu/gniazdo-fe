import type { Page } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { expectAccessible } from './support/checks.ts';
import {
	type Building,
	building,
	failure,
	type Review,
	review,
	signIn,
	user,
} from './support/data.ts';
import { expect, type MockApi, test } from './support/mock.ts';

const t = useTranslations('en');
const createPath = (buildingId: string) => `/en/reviews/create?building=${buildingId}`;
const publish = (page: Page) => page.getByRole('button', { name: t('reviewForm.publish') }).click();

async function fillInMinimum(page: Page) {
	await page.getByRole('radio', { name: t('review.owner') }).check();
	const movedIn = page.getByRole('group', { name: t('reviewForm.livedFrom') });
	await movedIn.getByLabel(t('reviewForm.month')).selectOption('01');
	await movedIn.getByLabel(t('reviewForm.year')).selectOption('2020');
	await page.getByLabel(t('reviewForm.stillHere')).check();
	await page.getByLabel(t('reviewForm.floor')).fill('3');
	await page.getByRole('button', { name: t('reviewForm.next') }).click();
	await page
		.getByRole('group', { name: t('rating.comfort'), exact: true })
		.getByRole('radio', { name: '4' })
		.check();
}

/** The form for a building someone else has reviewed; publishing answers with `saved`. */
async function openForm(api: MockApi, mine: Review[] = []) {
	const place = building();
	await api.answer('GET', '/api/buildings/{id}', 200, place, { path: { id: place.id } });
	await api.answer('GET', '/api/me/reviews', 200, mine);
	return place;
}

async function publishes(api: MockApi, place: Building, fields: Partial<Review> = {}) {
	const saved = review(place, { isMine: true, ...fields });
	await api.answer('POST', '/api/reviews', 201, saved);
	await api.answer('GET', '/api/reviews/{id}', 200, saved, { path: { id: saved.id } });
	return saved;
}

async function showMine(api: MockApi, fields: Partial<Review> = {}) {
	const mine = review(building(), { isMine: true, ...fields });
	await api.answer('GET', '/api/reviews/{id}', 200, mine, { path: { id: mine.id } });
	return mine;
}

test.describe('filling in', () => {
	test.beforeEach(({ api }) => signIn(api).then(() => undefined));

	test('lists what is missing and leads to it', async ({ page, api }) => {
		await page.goto(createPath((await openForm(api)).id));
		await publish(page);

		const summary = page.getByRole('alert').filter({ hasText: t('reviewForm.checkForm') });
		await expect(summary).toBeFocused();
		await expect(summary.getByRole('listitem')).toHaveText([
			t('reviewForm.error.residentType'),
			t('reviewForm.error.livedFrom'),
			t('reviewForm.error.livedTo'),
			t('reviewForm.error.floor'),
			t('reviewForm.error.ratings'),
		]);
		await expectAccessible(page);

		await summary.getByRole('link', { name: t('reviewForm.error.floor') }).click();
		const floor = page.getByLabel(t('reviewForm.floor'));
		await expect(floor).toBeFocused();
		await expect(floor).toHaveAttribute('aria-invalid', 'true');
		await expect(floor).toHaveAccessibleDescription(new RegExp(t('reviewForm.error.floor')));
		await floor.fill('2');
		await expect(floor).toHaveAttribute('aria-invalid', 'false');
		expect(await api.requests('POST', '/api/reviews')).toEqual([]);
	});

	test('refuses impossible dates', async ({ page, api }) => {
		await page.goto(createPath((await openForm(api)).id));
		for (const [name, month, year] of [
			[t('reviewForm.livedFrom'), '09', '2024'],
			[t('reviewForm.livedTo'), '03', '2023'],
		] as const) {
			const group = page.getByRole('group', { name });
			await group.getByLabel(t('reviewForm.month')).selectOption(month);
			await group.getByLabel(t('reviewForm.year')).selectOption(year);
		}
		await publish(page);
		await expect(page.getByRole('group', { name: t('reviewForm.livedTo') })).toContainText(
			t('reviewForm.error.livedToOrder'),
		);
	});

	test('closed sections show what was entered, and a rating can be removed', async ({
		page,
		api,
	}) => {
		await page.goto(createPath((await openForm(api)).id));
		await fillInMinimum(page);
		await expect(page.locator('summary').nth(0)).toContainText(
			'Owner · 01.2020 – present · floor 3',
		);
		await expect(page.locator('summary').nth(1)).toContainText('Rated: 1 of 11');

		await page
			.getByRole('button', { name: `${t('reviewForm.clearRating')}: ${t('rating.comfort')}` })
			.click();
		await expect(page.locator('summary').nth(1)).toContainText(t('reviewForm.noRatings'));
	});

	test('warns about contact details before publishing', async ({ page, api }) => {
		const place = await openForm(api);
		await publishes(api, place, { status: 'held', holdReasons: ['phone'] });
		await page.goto(createPath(place.id));
		await fillInMinimum(page);
		await page.getByRole('button', { name: t('reviewForm.next') }).click();
		const description = page.getByLabel(t('reviewForm.description'));
		await expect(page.getByText(t('reviewForm.contactWarning'))).toBeHidden();
		await description.fill('Call 501 234 567');
		await expect(page.getByText(t('reviewForm.contactWarning'))).toBeVisible();
		await publish(page);
		await expect(page.getByText(t('review.heldTitle'))).toBeVisible();
		expect(await api.sent('POST', '/api/reviews')).toMatchObject({
			building: { id: place.id },
			residentType: 'owner',
			livedFrom: '2020-01',
			floor: 3,
			description: 'Call 501 234 567',
			ratings: { comfort: 4 },
		});
	});

	test('keeps the answers when publishing fails or the session ends', async ({ page, api }) => {
		const place = await openForm(api);
		await publishes(api, place);
		await api.answer('POST', '/api/reviews', 401, failure(401, 'UNAUTHORIZED'), { times: 1 });
		await api.broken('POST', '/api/reviews', { times: 1 });
		const limited = failure(429, 'TOO_MANY_REQUESTS');
		await api.answer('POST', '/api/reviews', 429, limited, { times: 1 });
		await page.goto(createPath(place.id));
		await fillInMinimum(page);

		await publish(page);
		await expect(page.getByRole('alert')).toHaveText(t('error.tooMany'));
		await publish(page);
		await expect(page.getByRole('alert')).toContainText(t('error.unknown'));
		await publish(page);
		await expect(page.getByRole('alert')).toContainText(t('reviewForm.signedOut'));
		await publish(page);
		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
	});
});

test('waits for a confirmed email without losing the answers', async ({ page, api }) => {
	await signIn(api, { emailVerified: false });
	const place = await openForm(api);
	await publishes(api, place);
	await api.answer('POST', '/api/reviews', 403, failure(403, 'email_unverified'), { times: 1 });
	await api.answer(
		'POST',
		'/api/auth/verify-email/resend',
		400,
		failure(400, 'EMAIL_ALREADY_VERIFIED'),
	);
	await page.goto(createPath(place.id));
	await expect(page.getByText(t('reviewForm.unverifiedTitle'))).toBeVisible();
	await fillInMinimum(page);
	await publish(page);
	await expect(page.getByRole('alert')).toContainText(t('reviewForm.notPublishedYet'));
	await expectAccessible(page);

	await page.getByRole('button', { name: t('verifyEmail.resend') }).click();
	await expect(page.getByText(t('verifyEmail.alreadyTitle'))).toBeVisible();
	await publish(page);
	await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
});

test('a second review of the same building leads to the first one', async ({ page, api }) => {
	await signIn(api);
	const place = building();
	const first = review(place, { isMine: true });
	await api.answer('GET', '/api/buildings/{id}', 200, place, { path: { id: place.id } });
	await api.answer('GET', '/api/me/reviews', 200, [first]);
	await api.answer('GET', '/api/reviews/{id}', 200, first, { path: { id: first.id } });
	await page.goto(createPath(place.id));
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('reviewForm.existsTitle'));
	await expectAccessible(page);
	await page.getByRole('link', { name: t('review.edit') }).click();
	await expect(page).toHaveURL(`/en/reviews/${first.id}/edit`);
});

test('asks to log in first, then comes back', async ({ page }) => {
	const path = createPath('some-building');
	await page.goto(path);
	await expect(page).toHaveURL(`/en/login?${new URLSearchParams({ return_url: path })}`);
});

test('there is no form for an unknown building', async ({ page, api }) => {
	await signIn(api);
	await api.answer('GET', '/api/buildings/{id}', 404, failure(404, 'BUILDING_NOT_FOUND'));
	await api.answer('GET', '/api/me/reviews', 200, []);
	const response = await page.goto(createPath('3f1c2b9e-0000-4000-8000-000000000000'));
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('building.missingTitle'));
});

test('only the author can edit a review, and not after it was removed', async ({ page, api }) => {
	await signIn(api);
	const someoneElses = review(building());
	await api.answer('GET', '/api/reviews/{id}', 200, someoneElses, {
		path: { id: someoneElses.id },
	});
	const response = await page.goto(`/en/reviews/${someoneElses.id}/edit`);
	expect(response?.status()).toBe(404);
	await page.goto(`/en/reviews/${someoneElses.id}`);
	await expect(page.getByRole('link', { name: t('review.edit') })).toHaveCount(0);
	await expect(page.getByRole('button', { name: t('review.delete') })).toHaveCount(0);

	const removed = await showMine(api, { status: 'removed' });
	await page.goto(`/en/reviews/${removed.id}/edit`);
	await expect(page).toHaveURL(`/en/reviews/${removed.id}`);
	await expect(page.getByRole('link', { name: t('review.edit') })).toHaveCount(0);
	await expect(page.getByRole('button', { name: t('review.delete') })).toBeVisible();
});

test('deleting can be cancelled', async ({ page, api }) => {
	await signIn(api);
	const { id } = await showMine(api);
	await page.goto(`/en/reviews/${id}`);
	const remove = page.getByRole('button', { name: t('review.delete') });
	await remove.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expectAccessible(page);
	await page.getByRole('button', { name: t('reviewForm.cancel') }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(remove).toBeFocused();
	expect(await api.requests('DELETE', '/api/reviews/{id}')).toEqual([]);
});

const leaveDialog = (page: Page) => page.getByRole('dialog', { name: t('reviewForm.leaveTitle') });
const languageSelect = (page: Page) => page.getByRole('combobox', { name: t('site.language') });
const stay = (page: Page) =>
	leaveDialog(page)
		.getByRole('button', { name: t('reviewForm.stayHere') })
		.click();
const leave = (page: Page) =>
	leaveDialog(page)
		.getByRole('button', { name: t('reviewForm.leave') })
		.click();

test.describe('leaving the form', () => {
	test.beforeEach(({ api }) => signIn(api).then(() => undefined));

	test('asks before the answers are lost', async ({ page, api }) => {
		const path = createPath((await openForm(api)).id);
		await api.answer('PATCH', '/api/me', 200, user({ language: 'pl' }));
		await page.goto(path);
		await fillInMinimum(page);

		await languageSelect(page).selectOption('Polski');
		await expect(leaveDialog(page)).toBeVisible();
		await expectAccessible(page);
		await stay(page);
		await expect(leaveDialog(page)).toBeHidden();
		await expect(page).toHaveURL(path);
		await expect(languageSelect(page).locator('option:checked')).toHaveText('English');
		await expect(page.locator('summary').nth(1)).toContainText('Rated: 1 of 11');

		const account = page.getByRole('banner').getByRole('link', { name: t('nav.account') });
		await account.click();
		await page.keyboard.press('Escape');
		await expect(leaveDialog(page)).toBeHidden();
		await expect(account).toBeFocused();
		await expect(page).toHaveURL(path);

		const browserWarnings: string[] = [];
		page.on('dialog', (warning) => {
			browserWarnings.push(warning.type());
			void warning.accept();
		});
		await languageSelect(page).selectOption('Polski');
		await leave(page);
		await expect(page).toHaveURL(path.replace('/en/', '/pl/'));
		expect(browserWarnings).toEqual([]);
	});

	test('the browser warns before the page is reloaded', async ({ page, api }) => {
		await page.goto(createPath((await openForm(api)).id));
		await fillInMinimum(page);
		const warning = page.waitForEvent('dialog');
		const reload = page.reload();
		expect((await warning).type()).toBe('beforeunload');
		await (await warning).accept();
		await reload;
	});

	test('does not ask when nothing changed or the changes are saved', async ({ page, api }) => {
		const mine = await showMine(api, { description: 'Quiet.\nWarm.' });
		await api.answer('PUT', '/api/reviews/{id}', 200, mine, { path: { id: mine.id } });
		const browserWarnings: string[] = [];
		page.on('dialog', (warning) => {
			browserWarnings.push(warning.type());
			void warning.accept();
		});
		await page.goto(`/en/reviews/${mine.id}/edit`);
		const floor = page.getByLabel(t('reviewForm.floor'));
		const before = await floor.inputValue();
		await floor.fill('9');
		await floor.fill(before);
		await page.getByRole('link', { name: t('reviewForm.cancel') }).click();
		await expect(page).toHaveURL(`/en/reviews/${mine.id}`);

		await page.goto(`/en/reviews/${mine.id}/edit`);
		await floor.fill('9');
		await page.getByRole('link', { name: t('reviewForm.cancel') }).click();
		await expect(leaveDialog(page)).toBeVisible();
		await stay(page);
		await page.getByRole('button', { name: t('reviewForm.save') }).click();
		await expect(page).toHaveURL(`/en/reviews/${mine.id}?published`);
		expect(browserWarnings).toEqual([]);
	});
});
