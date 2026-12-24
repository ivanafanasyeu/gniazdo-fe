import type { Page } from '@playwright/test';

import { useTranslations } from '../src/i18n/index.ts';
import { MAP_FILE } from '../src/lib/map.ts';
import { collectErrors, expectAccessible } from './support/checks.ts';
import { failure, showBuilding } from './support/data.ts';
import { mapBuilding, mapGroup, stubMap } from './support/map.ts';
import { expect, type MockApi, test } from './support/mock.ts';

const t = useTranslations('en');
const inTheArea = { latitude: 52.23, longitude: 21.01 };

const marker = (page: Page, name: string) => page.getByRole('button', { name });
const buildingMarker = (page: Page) => marker(page, 'Przykładowa 12, 3.9 / 5');
const groupMarker = (page: Page) => marker(page, t('map.group').replace('{count}', '14'));

type Items = (ReturnType<typeof mapBuilding> | ReturnType<typeof mapGroup>)[];
const showItems = (api: MockApi, items: Items) =>
	api.answer('GET', '/api/map/buildings', 200, { items });

async function lastArea(api: MockApi) {
	const query = (await api.requests('GET', '/api/map/buildings')).at(-1)?.query;
	const [west = 0, south = 0, east = 0, north = 0] = (query?.['bbox'] ?? '').split(',').map(Number);
	return { west, south, east, north, zoom: Number(query?.['zoom']) };
}

test.beforeEach(({ page }) => stubMap(page));

test(
	'M8 look around the map and read about a building',
	{ tag: '@main' },
	async ({ page, api }) => {
		const { id } = await showBuilding(api, []);
		await showItems(api, [mapBuilding({ id }), mapGroup()]);
		const errors = collectErrors(page);

		await page.goto('/en/browse');
		await page.getByRole('link', { name: t('map.open') }).click();
		await expect(page).toHaveURL('/en/map');
		await expect(groupMarker(page)).toBeVisible();
		const { west, south, east, north } = await lastArea(api);
		expect(west, 'the whole country is visible').toBeLessThan(14.1);
		expect(south).toBeLessThan(49.1);
		expect(east).toBeGreaterThan(24.1);
		expect(north).toBeGreaterThan(54.8);

		await buildingMarker(page).click();
		const chosen = page.getByRole('region', { name: 'Przykładowa 12' });
		await expect(chosen).toContainText('00-000 Przykładowo');
		await expect(chosen).toContainText('3.9 / 5');
		await expect(chosen).toContainText('7 reviews');
		await chosen.getByRole('link', { name: t('map.seeReviews') }).click();
		await expect(page).toHaveURL(`/en/buildings/${id}`);
		expect(errors).toEqual([]);
	},
);

test('reads well with a building chosen', { tag: '@layout' }, async ({ page, api }) => {
	await showItems(api, [mapBuilding(), mapGroup()]);
	await page.goto('/en/map');
	await buildingMarker(page).click();
	await expect(page.getByRole('link', { name: t('map.seeReviews') })).toBeInViewport();
	const credit = page.getByRole('main').getByRole('link', { name: t('site.osm') });
	await credit.click({ trial: true });
	await expectAccessible(page);
	expect((await buildingMarker(page).boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

test('a building can be chosen and closed with the keyboard', async ({ page, api }) => {
	await showItems(api, [mapBuilding()]);
	await page.goto('/en/map');
	await buildingMarker(page).focus();
	await page.keyboard.press('Enter');
	await expect(buildingMarker(page)).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('heading', { name: 'Przykładowa 12' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('region', { name: 'Przykładowa 12' })).toBeHidden();
	await expect(buildingMarker(page)).toBeFocused();
	await expect(buildingMarker(page)).toHaveAttribute('aria-pressed', 'false');
});

test('a group opens into its buildings', async ({ page, api }) => {
	await showItems(api, [mapGroup()]);
	await page.goto('/en/map');
	await expect(groupMarker(page)).toBeVisible();
	const before = await lastArea(api);
	await showItems(api, [mapBuilding({ location: { lat: 50.1, lng: 20 } })]);
	await groupMarker(page).click();
	await expect(buildingMarker(page)).toBeVisible();
	await expect(groupMarker(page)).toBeHidden();
	const after = await lastArea(api);
	expect(after.zoom).toBeGreaterThan(before.zoom);
	expect(after.west).toBeLessThan(19.9);
	expect(after.east).toBeGreaterThan(20.1);
});

test('a group of buildings in one place still opens', async ({ page, api }) => {
	await showItems(api, [mapGroup({ bounds: [20, 50.1, 20, 50.1] })]);
	await page.goto('/en/map');
	const before = await groupMarker(page)
		.waitFor()
		.then(() => lastArea(api));
	await groupMarker(page).click();
	await expect.poll(async () => (await lastArea(api)).zoom).toBeGreaterThan(before.zoom);
});

test('zooming asks for the buildings in the new area', async ({ page, api }) => {
	await showItems(api, [mapBuilding()]);
	await page.goto('/en/map');
	await expect(buildingMarker(page)).toBeVisible();
	const { zoom } = await lastArea(api);
	await page.getByRole('button', { name: t('map.zoomIn') }).click();
	await expect.poll(async () => (await lastArea(api)).zoom).toBe(zoom + 1);
	await page.getByRole('button', { name: t('map.zoomOut') }).click();
	await expect.poll(async () => (await lastArea(api)).zoom).toBe(zoom);
});

test.describe('with the location allowed', () => {
	test.use({ permissions: ['geolocation'], geolocation: inTheArea });

	test('opens where the visitor is', async ({ page, api }) => {
		await showItems(api, []);
		await page.goto('/en/map');
		await expect(page.getByRole('img', { name: t('map.location') })).toBeVisible();
		await expect.poll(async () => (await lastArea(api)).zoom).toBe(14);
		const { west, east, south, north } = await lastArea(api);
		expect(west).toBeLessThan(inTheArea.longitude);
		expect(east).toBeGreaterThan(inTheArea.longitude);
		expect(south).toBeLessThan(inTheArea.latitude);
		expect(north).toBeGreaterThan(inTheArea.latitude);
	});

	test('shows the country to a visitor outside it, and says why when asked', async ({
		page,
		api,
		context,
	}) => {
		await context.setGeolocation({ latitude: 48.85, longitude: 2.35 });
		await showItems(api, [mapBuilding()]);
		await page.goto('/en/map');
		await expect(page.getByText(t('map.missing'))).toBeVisible();
		await page.getByRole('button', { name: t('map.nearMe') }).click();
		await expect(page.getByText(t('map.outside'))).toBeVisible();
		await expect(page.getByRole('img', { name: t('map.location') })).toHaveCount(0);
	});
});

test('a refused location is mentioned only when asked for', async ({ page, api }) => {
	await showItems(api, [mapBuilding()]);
	await page.goto('/en/map');
	await expect(buildingMarker(page)).toBeVisible();
	await expect(page.getByText(t('map.noLocation'))).toBeHidden();
	await page.getByRole('button', { name: t('map.nearMe') }).click();
	await expect(page.getByText(t('map.noLocation'))).toBeVisible();
	await expectAccessible(page);
});

test('an area without reviews offers to add the first one', async ({ page, api }) => {
	await showItems(api, []);
	await page.goto('/en/map');
	await expect(page.getByText(t('map.empty'))).toBeVisible();
	await expect(page.getByRole('link', { name: t('search.addFirst') })).toHaveAttribute(
		'href',
		'/en/reviews/create',
	);
	await expectAccessible(page);
});

test('buildings that did not load can be asked for again', async ({ page, api }) => {
	await api.answer('GET', '/api/map/buildings', 429, failure(429, 'TOO_MANY_REQUESTS'));
	await page.goto('/en/map');
	await expect(page.getByText(t('map.buildingsFailed'))).toBeVisible();
	await expectAccessible(page);
	await showItems(api, [mapBuilding()]);
	await page.getByRole('button', { name: t('map.retry') }).click();
	await expect(buildingMarker(page)).toBeVisible();
	await expect(page.getByText(t('map.buildingsFailed'))).toBeHidden();
});

test('without the map file it leads to the search', { tag: '@layout' }, async ({ page }) => {
	await page.route(`**${MAP_FILE}`, (route) => route.fulfill({ status: 404 }));
	await page.goto('/en/map');
	await expect(page.getByText(t('map.failed'))).toBeVisible();
	await expect(page.getByText(t('map.loading'))).toBeHidden();
	await expect(page.getByRole('button', { name: t('map.nearMe') })).toBeHidden();
	await expectAccessible(page);
	await page
		.getByRole('main')
		.getByRole('link', { name: t('map.toSearch') })
		.last()
		.click();
	await expect(page).toHaveURL('/en/browse');
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('leads to the search', async ({ page }) => {
		await page.goto('/en/map');
		await expect(page.locator('[data-loading] noscript p')).toHaveText(t('map.needsScript'));
		await expect(page.getByRole('link', { name: t('map.toSearch') })).toBeVisible();
	});
});
