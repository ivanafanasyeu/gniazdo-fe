import { useTranslations } from '../src/i18n/index.ts';
import { collectErrors } from './support/checks.ts';
import {
	building,
	EMAIL,
	meIs,
	PASSWORD,
	review,
	showBuilding,
	signIn,
	user,
} from './support/data.ts';
import { expect, reply, test } from './support/mock.ts';

const t = useTranslations('en');

test(
	'M2 review a known building and see it on the building page',
	{ tag: '@main' },
	async ({ page, api }) => {
		const place = building();
		const before = review(place);
		await showBuilding(api, [before], { id: place.id });
		await api.answer('GET', '/api/me/reviews', 200, []);
		await api.answer('POST', '/api/auth/sign-in', 200, user(), { after: [meIs(user())] });
		const mine = review(place, {
			isMine: true,
			livedFrom: '2022-09',
			floor: 0,
			position: ['s'],
			description: 'Warm.\nNo parking in the evening.',
			ratings: { comfort: null, temperature: 5, parking: 1 },
		});
		const after = building({ id: place.id }, [mine, before]);
		await api.answer('POST', '/api/reviews', 201, mine, {
			after: [
				reply('GET', '/api/buildings/{id}', 200, after, { path: { id: place.id } }),
				reply(
					'GET',
					'/api/buildings/{id}/reviews',
					200,
					{ items: [mine, before], nextCursor: null },
					{
						path: { id: place.id },
					},
				),
			],
		});
		await api.answer('GET', '/api/reviews/{id}', 200, mine, { path: { id: mine.id } });
		const errors = collectErrors(page);

		await page.goto(`/en/buildings/${place.id}`);
		await page
			.getByRole('main')
			.getByRole('link', { name: t('review.add') })
			.click();
		await page.getByLabel(t('field.email')).fill(EMAIL);
		await page.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: t('login.submit') }).click();

		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.add'));
		await page.getByRole('radio', { name: t('review.tenant') }).check();
		const movedIn = page.getByRole('group', { name: t('reviewForm.livedFrom') });
		await movedIn.getByLabel(t('reviewForm.month')).selectOption('September');
		await movedIn.getByLabel(t('reviewForm.year')).selectOption('2022');
		await page.getByLabel(t('reviewForm.stillHere')).check();
		await page.getByLabel(t('reviewForm.floor')).fill('0');
		await page.getByRole('checkbox', { name: t('side.s') }).check();
		await page.getByRole('button', { name: t('reviewForm.next') }).click();

		const rate = (name: string, value: string) =>
			page.getByRole('group', { name, exact: true }).getByRole('radio', { name: value }).check();
		await rate(t('rating.temperature'), '5');
		await rate(t('rating.parking'), '1');
		await page.getByRole('button', { name: t('reviewForm.next') }).click();
		await page.getByLabel(t('reviewForm.description')).fill('Warm.\nNo parking in the evening.');
		await page.getByRole('button', { name: t('reviewForm.publish') }).click();

		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
		expect(await api.sent('POST', '/api/reviews')).toEqual({
			building: { id: place.id },
			residentType: 'tenant',
			livedFrom: '2022-09',
			livedTo: null,
			floor: 0,
			position: ['s'],
			description: 'Warm.\nNo parking in the evening.',
			ratings: expect.objectContaining({ temperature: 5, parking: 1 }),
		});
		await page.getByRole('link', { name: t('review.seeAll') }).click();

		await expect(page.getByText('2 reviews')).toBeVisible();
		const shown = page.getByRole('article').first();
		await expect(shown).toContainText('Tenant');
		await expect(shown).toContainText('09.2022 – present · floor 0 · south');
		await expect(shown).toContainText('No parking in the evening.');
		expect(errors).toEqual([]);
	},
);

test(
	'M4 edit a held review so it is published, and delete a review',
	{ tag: '@main' },
	async ({ page, api }) => {
		await signIn(api);
		const place = building();
		const held = review(place, {
			isMine: true,
			status: 'held',
			holdReasons: ['email'],
			residentType: 'owner',
			livedFrom: '2019-04',
			livedTo: '2024-01',
			floor: 7,
			position: ['n', 'e'],
			description: 'Quiet. Write to anna@example.com',
			ratings: { comfort: null, noiseOutside: 5, payments: 2 },
		});
		const published = {
			...held,
			status: 'published' as const,
			holdReasons: [],
			description: 'Quiet.',
		};
		const path = { id: held.id };
		await api.answer('GET', '/api/reviews/{id}', 200, held, { path });
		await api.answer('PUT', '/api/reviews/{id}', 200, published, {
			path,
			after: [reply('GET', '/api/reviews/{id}', 200, published, { path })],
		});
		await api.answer('DELETE', '/api/reviews/{id}', 204, undefined, { path });
		await showBuilding(api, [], { id: place.id });
		const errors = collectErrors(page);

		await page.goto(`/en/reviews/${held.id}`);
		await page.getByRole('link', { name: t('review.fix') }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('reviewForm.editTitle'));
		await page.getByLabel(t('reviewForm.description')).fill('Quiet.');
		await page.getByRole('button', { name: t('reviewForm.save') }).click();

		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
		expect(await api.sent('PUT', '/api/reviews/{id}')).toMatchObject({
			residentType: 'owner',
			livedFrom: '2019-04',
			livedTo: '2024-01',
			floor: 7,
			description: 'Quiet.',
		});
		const shown = page.getByRole('article');
		await expect(shown).toContainText('Owner');
		await expect(shown).toContainText('04.2019 – 01.2024 · floor 7 · north, east');
		await expect(shown).toContainText('2/5');

		await page.getByRole('button', { name: t('review.delete') }).click();
		await page
			.getByRole('dialog')
			.getByRole('button', { name: t('review.deleteConfirm') })
			.click();
		await expect(page).toHaveURL(`/en/buildings/${place.id}`);
		await expect(page.getByText(t('building.noReviews'))).toBeVisible();
		expect(errors).toEqual([]);
	},
);
