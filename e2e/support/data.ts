import { randomUUID } from 'node:crypto';

import type { components } from '../../src/lib/api/schema.d.ts';
import { type MockApi, reply } from './mock.ts';

type Schemas = components['schemas'];
export type User = Schemas['User'];
export type Building = Schemas['Building'];
export type Review = Schemas['Review'];
type Ratings = Review['ratings'];
type Scores = Schemas['Scores'];

export const PASSWORD = 'correct horse battery';
export const EMAIL = 'anna@example.com';
const NOW = '2026-12-01T10:00:00.000Z';

export function user(fields: Partial<User> = {}): User {
	return {
		id: randomUUID(),
		email: EMAIL,
		language: 'en',
		emailVerified: true,
		createdAt: NOW,
		...fields,
	};
}

export const meIs = (me: User) => reply('GET', '/api/me', 200, me);
export const signedOut = () => reply('GET', '/api/me', 401, failure(401, 'UNAUTHORIZED'));

export async function signIn(api: MockApi, fields: Partial<User> = {}): Promise<User> {
	const me = user(fields);
	await api.add(meIs(me));
	return me;
}

const noRatings: Ratings = {
	noiseOutside: null,
	noiseInside: null,
	comfort: null,
	payments: null,
	utilitiesServices: null,
	managingCompany: null,
	parking: null,
	neighbours: null,
	facilities: null,
	temperature: null,
	transport: null,
};

/** The scores as the backend calculates them: plain averages of the reviews given. */
export function scoresOf(reviews: Review[]): Scores {
	const ratings = Object.fromEntries(
		Object.keys(noRatings).map((name) => {
			const given = reviews
				.map((item) => item.ratings[name as keyof Ratings])
				.filter((value) => value !== null);
			const average = given.reduce((sum, value) => sum + value, 0) / given.length;
			return [name, given.length ? { average, count: given.length } : null];
		}),
	) as Scores['ratings'];
	const averages = Object.values(ratings).flatMap((rating) => (rating ? [rating.average] : []));
	return {
		reviewCount: reviews.length,
		overall: averages.length
			? averages.reduce((sum, value) => sum + value, 0) / averages.length
			: null,
		ratings,
	};
}

export function building(fields: Partial<Building> = {}, reviews: Review[] = []): Building {
	return {
		id: randomUUID(),
		address: 'Przykładowa 12',
		countryCode: 'PL',
		city: 'Przykładowo',
		street: 'Przykładowa',
		houseNumber: '12',
		postalCode: '00-000',
		location: { lat: 50.1, lng: 19 },
		developer: null,
		scores: scoresOf(reviews),
		...fields,
	};
}

export function review(
	of: Pick<Building, 'id' | 'address' | 'city'>,
	{ ratings, ...fields }: Partial<Omit<Review, 'ratings'>> & { ratings?: Partial<Ratings> } = {},
): Review {
	return {
		id: randomUUID(),
		buildingId: of.id,
		building: { id: of.id, address: of.address, city: of.city },
		residentType: 'tenant',
		livedFrom: '2022-09',
		livedTo: null,
		floor: 1,
		position: [],
		description: null,
		ratings: { ...noRatings, comfort: 4, ...ratings },
		isMine: false,
		status: 'published',
		createdAt: NOW,
		updatedAt: NOW,
		...fields,
	};
}

/** The building page asks for the building and its first page of reviews. */
export async function showBuilding(
	api: MockApi,
	reviews: Review[],
	fields: Partial<Building> = {},
) {
	const shown = building(fields, reviews);
	const path = { id: shown.id };
	await api.answer('GET', '/api/buildings/{id}', 200, shown, { path });
	await api.answer(
		'GET',
		'/api/buildings/{id}/reviews',
		200,
		{ items: reviews, nextCursor: null },
		{ path },
	);
	return shown;
}

/** The building page asks for both at once. */
export async function missingBuilding(api: MockApi, id: string = randomUUID()): Promise<string> {
	const path = { id };
	const answer = failure(404, 'BUILDING_NOT_FOUND');
	await api.answer('GET', '/api/buildings/{id}', 404, answer, { path });
	await api.answer('GET', '/api/buildings/{id}/reviews', 404, answer, { path });
	return id;
}

export function failure(statusCode: number, code: string, fields: string[] = []) {
	return {
		statusCode,
		error: 'Error',
		message: code,
		code,
		...(fields.length && { details: fields.map((path) => ({ path, message: 'wrong' })) }),
	};
}

/** OSM's ids for a building the API hasn't stored yet. */
export const newPlace = {
	source: 'osm' as const,
	externalId: 'W123456',
	location: { lat: 50.1, lng: 19 },
};
