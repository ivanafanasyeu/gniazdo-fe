import type { MessageKey } from '@/i18n/en.ts';

import type { components, operations } from './api/schema.d.ts';

export const MIN_QUERY = 3;
export const MAX_QUERY = 200;

type Results = components['schemas']['SearchResults'];
export type BuildingRef = components['schemas']['CreateReviewRequest']['building'];
type OsmBuilding = Exclude<BuildingRef, { id: string }>;

export interface Search {
	items: Results['items'];
	message?: MessageKey;
}

type Query = operations['search']['parameters']['query'];
type Get = (query: Query) => Promise<{ data?: Results; response: Response }>;

/** Until /browse has the country select (screens.md, batch 6), the only country the API accepts. */
const COUNTRY = 'PL';

export async function searchBuildings(get: Get, text: string): Promise<Search> {
	const query = text.trim();
	if (!query) return { items: [] };
	if (query.length < MIN_QUERY) return { items: [], message: 'search.tooShort' };
	try {
		const { data, response } = await get({ q: query, country: COUNTRY });
		if (data) {
			const { items, incomplete } = data;
			if (items.length > 0) return incomplete ? { items, message: 'search.incomplete' } : { items };
			return { items, message: incomplete ? 'search.unavailable' : 'search.none' };
		}
		if (response.status === 400) return { items: [], message: 'search.none' };
	} catch {
		console.error('Search failed: no answer from the backend');
	}
	return { items: [], message: 'search.unavailable' };
}

/** Never the address itself: what a link claims must not be shown as a checked address. */
export function buildingQuery(building: BuildingRef): string {
	if ('id' in building) return `building=${building.id}`;
	const { source, externalId, location } = building;
	return new URLSearchParams({
		source,
		externalId,
		lat: `${location.lat}`,
		lng: `${location.lng}`,
	}).toString();
}

export function readReference(query: URLSearchParams): OsmBuilding | undefined {
	const externalId = query.get('externalId');
	const lat = Number.parseFloat(query.get('lat') ?? '');
	const lng = Number.parseFloat(query.get('lng') ?? '');
	if (!externalId || Number.isNaN(lat) || Number.isNaN(lng)) return undefined;
	return { source: 'osm', externalId, location: { lat, lng } };
}

export function splitAddress(address: string): [string, string] {
	const [first = '', ...rest] = address.split(', ');
	return [first, rest.join(', ')];
}
