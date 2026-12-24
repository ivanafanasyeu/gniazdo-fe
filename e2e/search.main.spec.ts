import { useTranslations } from '../src/i18n/index.ts';
import { collectErrors } from './support/checks.ts';
import {
	building,
	EMAIL,
	meIs,
	newPlace,
	PASSWORD,
	review,
	showBuilding,
	user,
} from './support/data.ts';
import { expect, reply, test } from './support/mock.ts';

const t = useTranslations('en');
const address = 'Przykładowa 12';

test(
	'M3 find a new address, review it and see it on the building page',
	{ tag: '@main' },
	async ({ page, api }) => {
		await api.answer('POST', '/api/auth/sign-in', 200, user(), { after: [meIs(user())] });
		await api.answer('GET', '/api/search', 200, {
			items: [{ address: `${address}, 00-000 Przykładowo`, building: newPlace, reviewCount: 0 }],
			incomplete: false,
		});
		await api.answer('GET', '/api/buildings/lookup', 200, {
			id: null,
			address: `${address}, 00-000 Przykładowo`,
			city: 'Przykładowo',
			countryCode: 'PL',
		});
		const place = building();
		const mine = review(place, {
			isMine: true,
			residentType: 'owner',
			livedFrom: '2020-01',
			floor: 3,
		});
		await api.answer('POST', '/api/reviews', 201, mine);
		await api.answer('GET', '/api/reviews/{id}', 200, mine, { path: { id: mine.id } });
		await showBuilding(api, [mine], { id: place.id });
		const errors = collectErrors(page);

		await page.goto('/en');
		await page
			.getByRole('banner')
			.getByRole('link', { name: t('review.add') })
			.click();
		await page.getByLabel(t('field.email')).fill(EMAIL);
		await page.getByLabel(t('field.password'), { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: t('login.submit') }).click();

		await page.getByLabel(t('search.label')).pressSequentially(address);
		await page.getByRole('link', { name: new RegExp(address) }).click();

		await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('review.add'));
		await expect(page.getByText(`${address}, 00-000 Przykładowo`)).toBeVisible();
		await expect(page.getByText(t('reviewForm.firstReview'))).toBeVisible();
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
		await page.getByRole('button', { name: t('reviewForm.publish') }).click();

		await expect(page.getByText(t('review.publishedTitle'))).toBeVisible();
		expect(await api.sent('POST', '/api/reviews')).toMatchObject({ building: newPlace });
		await page.getByRole('link', { name: t('review.seeAll') }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(address);
		await expect(page.getByText('1 review', { exact: true })).toBeVisible();
		expect(errors).toEqual([]);
	},
);

test(
	'M6 find a building and read its scores and reviews',
	{ tag: '@main' },
	async ({ page, api }) => {
		const place = building();
		const quiet = review(place, {
			description: 'Quiet and bright.',
			ratings: { comfort: null, noiseOutside: 5 },
		});
		await showBuilding(api, [quiet], { id: place.id });
		await api.add(
			reply('GET', '/api/search', 200, {
				items: [{ address, building: { id: place.id }, reviewCount: 1 }],
				incomplete: false,
			}),
		);
		const errors = collectErrors(page);

		await page.goto('/en');
		await page.getByLabel(t('search.label')).fill(`ul. ${address}`);
		await page.getByRole('button', { name: t('search.submit') }).click();
		const result = page.getByRole('listitem').filter({ hasText: address });
		await expect(result).toContainText('1 review');
		await result.getByRole('link').click();

		await expect(page.getByText('5.0 / 5')).toBeVisible();
		await expect(page.getByRole('article')).toContainText('Quiet and bright.');
		expect(errors).toEqual([]);
	},
);
