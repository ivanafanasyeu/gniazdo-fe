import { describe, expect, it, vi } from 'vitest';

import { buildingQuery, readReference, searchBuildings, splitAddress } from './search.ts';

const osm = { source: 'osm' as const, externalId: 'W12', location: { lat: 50.1, lng: 19 } };
const answer = (status: number, data?: unknown) =>
	vi.fn().mockResolvedValue({ data, response: new Response(null, { status }) });

describe('searchBuildings', () => {
	it('asks nothing for an empty or too short text', async () => {
		const get = answer(200);
		expect(await searchBuildings(get, '  ')).toEqual({ items: [] });
		expect(await searchBuildings(get, ' ab ')).toEqual({ items: [], message: 'search.tooShort' });
		expect(get).not.toHaveBeenCalled();
	});

	it('searches in Poland until visitors can choose a country', async () => {
		const get = answer(200, { items: [], incomplete: false });
		await searchBuildings(get, ' przy ');
		expect(get).toHaveBeenCalledWith({ q: 'przy', country: 'PL' });
	});

	it('returns what was found', async () => {
		const items = [{ address: 'Przykładowa 12', building: osm, reviewCount: 0 }];
		expect(await searchBuildings(answer(200, { items, incomplete: false }), 'przy')).toEqual({
			items,
		});
	});

	it.each([
		[200, { items: [], incomplete: false }, 'search.none'],
		[200, { items: [], incomplete: true }, 'search.unavailable'],
		[400, undefined, 'search.none'],
		[503, undefined, 'search.unavailable'],
	])('explains %i %j', async (status, data, message) => {
		expect(await searchBuildings(answer(status, data), 'abc')).toEqual({ items: [], message });
	});

	it('says when the list may be incomplete', async () => {
		const items = [{ address: 'Przykładowa 12', building: { id: '1' }, reviewCount: 1 }];
		const result = await searchBuildings(answer(200, { items, incomplete: true }), 'abc');
		expect(result).toEqual({ items, message: 'search.incomplete' });
	});

	it('survives an outage', async () => {
		const get = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
		expect(await searchBuildings(get, 'abc')).toEqual({
			items: [],
			message: 'search.unavailable',
		});
	});
});

describe('building in the address', () => {
	it('is read back as it was written', () => {
		expect(buildingQuery({ id: 'a' })).toBe('building=a');
		expect(readReference(new URLSearchParams(buildingQuery(osm)))).toEqual(osm);
	});

	it.each([
		'',
		'building=a',
		'externalId=W1',
		'externalId=W1&lat=&lng=2',
		'externalId=W1&lat=x&lng=1',
	])('refuses "%s"', (query) => {
		expect(readReference(new URLSearchParams(query))).toBeUndefined();
	});
});

it('splits the address after the house number', () => {
	expect(splitAddress('Przykładowa 12, 00-000 Przykładowo')).toEqual([
		'Przykładowa 12',
		'00-000 Przykładowo',
	]);
	expect(splitAddress('Przykładowo 12')).toEqual(['Przykładowo 12', '']);
});
