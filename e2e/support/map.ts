import type { BrowserContext, Page } from '@playwright/test';

import type { components } from '../../src/lib/api/schema.d.ts';
import { MAP_FILE } from '../../src/lib/map.ts';

type MapBuilding = components['schemas']['MapBuilding'];
type MapGroup = components['schemas']['MapGroup'];

/** A valid map file without a single tile: https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md */
function emptyMap(): Buffer {
	const directory = Buffer.from([0]);
	const metadata = Buffer.from('{}');
	const header = Buffer.alloc(127);
	const end = header.length + directory.length + metadata.length;
	const NO_COMPRESSION = 1;
	const VECTOR_TILES = 1;
	header.write('PMTiles');
	header.writeUInt8(3, 7);
	const sections = [
		[header.length, directory.length],
		[header.length + directory.length, metadata.length],
		[end, 0],
		[end, 0],
	];
	for (const [index, value] of sections.flat().entries()) {
		header.writeBigUInt64LE(BigInt(value), 8 + index * 8);
	}
	header.writeUInt8(NO_COMPRESSION, 97);
	header.writeUInt8(NO_COMPRESSION, 98);
	header.writeUInt8(VECTOR_TILES, 99);
	header.writeUInt8(15, 101);
	for (const [index, degrees] of [-180, -85, 180, 85].entries()) {
		header.writeInt32LE(degrees * 1e7, 102 + index * 4);
	}
	return Buffer.concat([header, directory, metadata]);
}

export const stubMap = (target: Page | BrowserContext) =>
	target.route(`**${MAP_FILE}`, (route) =>
		route.fulfill({ body: emptyMap(), contentType: 'application/octet-stream' }),
	);

export function mapBuilding(fields: Partial<MapBuilding> = {}): MapBuilding {
	return {
		type: 'building',
		id: 'b0000000-0000-4000-8000-000000000001',
		location: { lat: 52, lng: 19 },
		address: 'Przykładowa 12, 00-000 Przykładowo',
		score: 3.9,
		reviewCount: 7,
		...fields,
	};
}

export function mapGroup(fields: Partial<MapGroup> = {}): MapGroup {
	return {
		type: 'group',
		location: { lat: 50.1, lng: 20 },
		count: 14,
		bounds: [19.9, 50, 20.1, 50.2],
		...fields,
	};
}
