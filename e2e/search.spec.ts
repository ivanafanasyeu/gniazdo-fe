import { useTranslations } from '../src/i18n/index.ts';
import { expectAccessible } from './support/checks.ts';
import { failure, newPlace, review, building, showBuilding, signIn } from './support/data.ts';
import { expect, type MockApi, test } from './support/mock.ts';

const t = useTranslations('en');
const address = 'Przykładowa 12';

async function finds(api: MockApi, found: { id: string } | typeof newPlace, reviewCount = 0) {
	await api.answer('GET', '/api/search', 200, {
		items: [{ address: `${address}, 00-000 Przykładowo`, building: found, reviewCount }],
		incomplete: false,
	});
}

test('the menu leads to the search and to adding a review', async ({ page }) => {
	await page.goto('/en');
	const menu = page.getByRole('navigation', { name: t('nav.main') });
	await menu.getByRole('link', { name: t('nav.search') }).click();
	await expect(page).toHaveURL('/en/browse');
	await expect(menu.getByRole('link', { name: t('nav.search') })).toHaveAttribute(
		'aria-current',
		'page',
	);
	await menu.getByRole('link', { name: t('review.add') }).click();
	await expect(page).toHaveURL(`/en/login?return_url=${encodeURIComponent('/en/reviews/create')}`);
});

test('shows results while typing, and keeps them in the address', async ({ page, api }) => {
	const { id } = await showBuilding(api, [review(building())]);
	await finds(api, { id }, 1);
	await page.goto('/en/browse');
	await page.getByLabel(t('search.label')).pressSequentially('przykladowa 12');
	await expect(page.getByRole('status')).toHaveText(`${t('search.found')}: 1`);
	await expectAccessible(page);
	expect((await api.requests('GET', '/api/search')).at(-1)?.query).toEqual({
		q: 'przykladowa 12',
		country: 'PL',
	});

	await page.reload();
	await page.getByRole('link', { name: new RegExp(address) }).click();
	await expect(page).toHaveURL(`/en/buildings/${id}`);
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('searches after pressing Enter', async ({ page, api }) => {
		await finds(api, newPlace);
		await page.goto('/en/browse');
		await page.getByLabel(t('search.label')).fill(address);
		await page.keyboard.press('Enter');
		await expect(page.getByRole('listitem').filter({ hasText: address })).toContainText(
			t('search.noReviews'),
		);
	});
});

test('a building without reviews offers to add the first one', async ({ page, api }) => {
	await finds(api, newPlace);
	await page.goto(`/en/browse?q=${address}`);
	const result = page.getByRole('listitem').filter({ hasText: address });
	await expect(result).toContainText(t('search.noReviews'));
	await expectAccessible(page);
	await result.getByRole('link', { name: t('search.addFirst') }).click();
	await expect(page).toHaveURL(/\/en\/login\?return_url=/);
	const returnUrl = new URL(page.url()).searchParams.get('return_url');
	expect(returnUrl).toContain(`externalId=${newPlace.externalId}`);
	expect(returnUrl).not.toContain('Przyk');
});

test('explains why there are no results', async ({ page, api }) => {
	await api.answer('GET', '/api/search', 200, { items: [], incomplete: false });
	await api.answer('GET', '/api/search', 503, failure(503, 'SERVICE_UNAVAILABLE'), {
		query: { q: 'Awaria 5' },
	});
	await api.answer('GET', '/api/search', 429, failure(429, 'TOO_MANY_REQUESTS'), {
		query: { q: 'Wiele 5' },
	});
	for (const [query, message] of [
		['Nieznana 5', 'search.none'],
		['Awaria 5', 'search.unavailable'],
		['Wiele 5', 'search.unavailable'],
		['ab', 'search.tooShort'],
	] as const) {
		const response = await page.goto(`/en/browse?q=${query}`);
		expect(response?.status(), query).toBe(200);
		await expect(page.getByRole('status')).toHaveText(t(message));
	}
	await expectAccessible(page);
});

test('the language can be changed without losing the search', async ({ page, api }) => {
	await finds(api, newPlace);
	await page.goto(`/en/browse?q=${address}`);
	await page.getByLabel(t('site.language')).selectOption('Polski');
	await expect(page).toHaveURL(/\/pl\/browse\?q=/);
	await expect(page.getByRole('listitem').filter({ hasText: address })).toBeVisible();
});

const reviewLink = ({ externalId, location } = newPlace) =>
	`/en/reviews/create?${new URLSearchParams({
		source: 'osm',
		externalId,
		lat: `${location.lat}`,
		lng: `${location.lng}`,
	})}`;

const lookup = {
	id: null,
	address: `${address}, 00-000 Przykładowo`,
	city: 'Przykładowo',
	countryCode: 'PL',
};

test.describe('choosing the building to review', () => {
	test.beforeEach(({ api }) => signIn(api).then(() => undefined));

	test('starts with the search, and the choice can be changed', async ({ page, api }) => {
		await page.goto('/en/reviews/create');
		await expect(page.getByText(t('reviewForm.findBuilding'))).toBeVisible();
		await expectAccessible(page);

		await api.answer('GET', '/api/buildings/lookup', 200, lookup);
		await page.goto(reviewLink());
		await expect(page.getByText(t('reviewForm.firstReview'))).toBeVisible();
		await expectAccessible(page);
		expect((await api.requests('GET', '/api/buildings/lookup'))[0]?.query).toEqual({
			source: 'osm',
			externalId: newPlace.externalId,
			lat: '50.1',
			lng: '19',
		});
		await page.getByRole('link', { name: t('reviewForm.changeBuilding') }).click();
		await expect(page).toHaveURL('/en/reviews/create');
	});

	test('an address someone has just reviewed is no longer new', async ({ page, api }) => {
		const place = building();
		await api.answer('GET', '/api/buildings/lookup', 200, { ...lookup, id: place.id });
		await api.answer('GET', '/api/buildings/{id}', 200, place, { path: { id: place.id } });
		await api.answer('GET', '/api/me/reviews', 200, []);
		await page.goto(reviewLink());
		await expect(page).toHaveURL(`/en/reviews/create?building=${place.id}`);
		await expect(page.getByText(t('reviewForm.firstReview'))).toHaveCount(0);
	});

	test('an address that does not exist is refused', async ({ page, api }) => {
		await api.answer('GET', '/api/buildings/lookup', 400, failure(400, 'BUILDING_NOT_RECOGNISED'));
		for (const path of [reviewLink(), '/en/reviews/create?source=osm&externalId=nope']) {
			const response = await page.goto(path);
			expect(response?.status(), path).toBe(404);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('building.missingTitle'));
		}
	});

	test('says so when addresses cannot be checked', async ({ page, api }) => {
		await api.answer('GET', '/api/buildings/lookup', 503, failure(503, 'SERVICE_UNAVAILABLE'));
		const response = await page.goto(reviewLink());
		expect(response?.status()).toBe(503);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('search.unavailable'));
	});

	test('says so when too many addresses were checked', async ({ page, api }) => {
		await api.answer('GET', '/api/buildings/lookup', 429, failure(429, 'TOO_MANY_REQUESTS'));
		const response = await page.goto(reviewLink());
		expect(response?.status()).toBe(429);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('search.unavailable'));
	});
});
