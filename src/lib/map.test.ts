import { describe, expect, it } from 'vitest';

import { isCovered, visibleArea } from './map.ts';

describe('visibleArea', () => {
	it('asks for the visible rectangle at a whole zoom', () => {
		expect(visibleArea([20.85, 52.1, 21.27, 52.37], 12.9)).toEqual({
			bbox: '20.85,52.1,21.27,52.37',
			zoom: '12',
		});
	});

	it('leaves out digits smaller than a metre', () => {
		expect(visibleArea([20.123456789, 52, 21, 53], 9).bbox).toBe('20.12346,52,21,53');
	});

	it('stays within the world', () => {
		expect(visibleArea([-200, -95, 190, 91], 1).bbox).toBe('-180,-90,180,90');
	});
});

describe('isCovered', () => {
	it('knows whether a place is in a supported country', () => {
		expect(isCovered({ lng: 21, lat: 52.2 })).toBe(true);
		expect(isCovered({ lng: 2.35, lat: 48.85 })).toBe(false);
	});
});
