import { gzipSync } from 'node:zlib';

import { devices, expect, type Page, type Response, test } from '@playwright/test';

import { newBuilding, postReviewAsSomeoneElse, signUp } from './support/backend.ts';

// KB, compressed (docs/testing.md)
const READING = { js: 15, css: 15, fonts: 200 };
const FORM = { ...READING, js: 40 };
const MAX_LAYOUT_SHIFT = 0.1;

const pages: {
	path: string;
	budget: typeof READING;
	/** Signs the page in if the address needs it. */
	create?: (baseURL: string | undefined, page: Page) => Promise<string>;
}[] = [
	{ path: '/pl', budget: READING },
	{ path: '/uk', budget: READING },
	{ path: '/pl/buildings/', budget: READING, create: createBuilding },
	{ path: '/pl/browse?q=przykladowa', budget: READING },
	{ path: '/pl/login', budget: FORM },
	{ path: '/pl/registration', budget: FORM },
	{ path: '/pl/delete-account?token=x', budget: FORM },
	{ path: '/pl/reviews/create?building=', budget: FORM, create: createBuildingAndSignIn },
];

const RUNS = 5;
const BUILDING_REVIEWS = 10;

const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;
const round = (value: number, digits = 0) => Number(value.toFixed(digits));

async function createBuilding(baseURL: string | undefined) {
	const review = {
		description: 'Ciepło zimą, ale trudno znaleźć miejsce do parkowania. '.repeat(5),
		ratings: { temperature: 5, parking: 2, comfort: 4, transport: 3 },
	};
	const { buildingId } = await postReviewAsSomeoneElse(baseURL, {
		...review,
		building: newBuilding(),
	});
	const building = { id: buildingId };
	await Promise.all(
		Array.from({ length: BUILDING_REVIEWS - 1 }, () =>
			postReviewAsSomeoneElse(baseURL, { ...review, building }),
		),
	);
	return buildingId;
}

async function createBuildingAndSignIn(baseURL: string | undefined, page: Page) {
	const { buildingId } = await postReviewAsSomeoneElse(baseURL, { building: newBuilding() });
	await signUp(page.request, { verified: true });
	return buildingId;
}

/** Compressed here, because in production the reverse proxy compresses, not the Astro server. */
async function measureSizes(page: Page, path: string) {
	const sizes = { js: 0, css: 0, fonts: 0 };
	const reads: Promise<void>[] = [];
	async function add(kind: keyof typeof sizes, response: Response) {
		const body = await response.body();
		sizes[kind] += kind === 'fonts' ? body.length : gzipSync(body).length;
	}
	page.on('response', (response) => {
		const type = response.request().resourceType();
		const kind = ({ script: 'js', stylesheet: 'css', font: 'fonts' } as const)[type];
		if (!kind) return;
		reads.push(add(kind, response));
	});
	await page.goto(path, { waitUntil: 'networkidle' });
	await Promise.all(reads);
	for (const [kind, selector] of [
		['js', 'script:not([src])'],
		['css', 'style'],
	] as const) {
		const inline = (await page.locator(selector).allTextContents()).join('\n');
		if (inline) sizes[kind] += gzipSync(inline).length;
	}
	return {
		js: round(sizes.js / 1000, 1),
		css: round(sizes.css / 1000, 1),
		fonts: round(sizes.fonts / 1000, 1),
	};
}

async function measureVisit(page: Page, path: string) {
	const devtools = await page.context().newCDPSession(page);
	await devtools.send('Network.enable');
	await devtools.send('Network.setCacheDisabled', { cacheDisabled: true });
	// Lighthouse's "slow 4G" values.
	await devtools.send('Network.emulateNetworkConditions', {
		offline: false,
		latency: 150,
		downloadThroughput: (1.6 * 1024 * 1024) / 8,
		uploadThroughput: (750 * 1024) / 8,
	});
	await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
	await page.goto(path, { waitUntil: 'networkidle' });
	const timing = await page.evaluate(
		() =>
			new Promise<{ lcp: number; cls: number; ttfb: number }>((resolve) => {
				let lcp = 0;
				let cls = 0;
				new PerformanceObserver((list) => {
					lcp = list.getEntries().at(-1)?.startTime ?? lcp;
				}).observe({ type: 'largest-contentful-paint', buffered: true });
				new PerformanceObserver((list) => {
					for (const entry of list.getEntries()) {
						if ('value' in entry) cls += Number(entry.value);
					}
				}).observe({ type: 'layout-shift', buffered: true });
				const [navigation] = performance.getEntriesByType('navigation');
				const ttfb = (navigation as PerformanceNavigationTiming).responseStart;
				setTimeout(() => resolve({ lcp, cls, ttfb }), 300);
			}),
	);
	await devtools.detach();
	return timing;
}

for (const { path: address, budget, create } of pages) {
	test(`${address} stays within the budget`, async ({ page, browser, baseURL }) => {
		const path = create ? address + (await create(baseURL, page)) : address;
		const storageState = await page.context().storageState();
		const sizes = await measureSizes(page, path);

		const visits: Awaited<ReturnType<typeof measureVisit>>[] = [];
		for (let run = 0; run < RUNS; run++) {
			const context = await browser.newContext({
				...devices['Pixel 7'],
				baseURL: baseURL ?? '',
				storageState,
			});
			visits.push(await measureVisit(await context.newPage(), path));
			await context.close();
		}
		const times = {
			lcp: round(median(visits.map(({ lcp }) => lcp))),
			ttfb: round(median(visits.map(({ ttfb }) => ttfb))),
			cls: round(Math.max(...visits.map(({ cls }) => cls)), 3),
		};
		console.log(
			`${path}  JS ${sizes.js} KB · CSS ${sizes.css} KB · fonts ${sizes.fonts} KB · ` +
				`LCP ${times.lcp} ms${times.lcp > 2500 ? ' (over 2500!)' : ''} · ` +
				`TTFB ${times.ttfb} ms${times.ttfb > 800 ? ' (over 800!)' : ''} · CLS ${times.cls}`,
		);

		expect.soft(sizes.js, 'JavaScript, KB').toBeLessThanOrEqual(budget.js);
		expect.soft(sizes.css, 'CSS, KB').toBeLessThanOrEqual(budget.css);
		expect.soft(sizes.fonts, 'fonts, KB').toBeLessThanOrEqual(budget.fonts);
		expect.soft(times.cls, 'layout shift').toBeLessThanOrEqual(MAX_LAYOUT_SHIFT);
	});
}
