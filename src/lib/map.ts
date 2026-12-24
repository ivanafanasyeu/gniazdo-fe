export const MAP_FILE = '/map-tiles/base.pmtiles';

export interface Place {
	lat: number;
	lng: number;
}

/** west, south, east, north */
type Box = [number, number, number, number];

/** Poland, as in gniazdo-be's `src/geocoding/photon.geocoder.ts` and `scripts/map-file.sh`. */
export const COUNTRY: Box = [14.07, 49, 24.15, 54.84];

export function isCovered({ lat, lng }: Place): boolean {
	const [west, south, east, north] = COUNTRY;
	return lng >= west && lng <= east && lat >= south && lat <= north;
}

const WORLD: Box = [-180, -90, 180, 90];

const withinWorld = (value: number, side: number) => {
	const limit = WORLD[side] ?? value;
	const kept = side < 2 ? Math.max(value, limit) : Math.min(value, limit);
	return Number(kept.toFixed(5));
};

export function visibleArea(bounds: number[], zoom: number): { bbox: string; zoom: string } {
	return { bbox: bounds.map(withinWorld).join(','), zoom: `${Math.floor(zoom)}` };
}
