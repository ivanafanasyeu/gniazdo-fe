import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

export interface MapColours {
	land: string;
	green: string;
	water: string;
	road: string;
	rail: string;
	building: string;
	buildingLine: string;
	border: string;
	text: string;
	halo: string;
}

const byZoom = (...stops: number[]): ExpressionSpecification => [
	'interpolate',
	['exponential', 1.6],
	['zoom'],
	...stops,
];

/**
 * Layers and kinds: https://docs.protomaps.com/basemaps/layers
 * There is no `glyphs` address, so MapLibre draws the labels with the page's own font.
 */
export function mapStyle(
	file: string,
	language: string,
	font: string,
	colours: MapColours,
): StyleSpecification {
	const source = 'base';
	const name: ExpressionSpecification = ['coalesce', ['get', `name:${language}`], ['get', 'name']];
	const text = { 'text-font': [font], 'text-field': name };
	const label = { 'text-color': colours.text, 'text-halo-color': colours.halo };
	return {
		version: 8,
		sources: { [source]: { type: 'vector', url: `pmtiles://${file}` } },
		layers: [
			{ id: 'background', type: 'background', paint: { 'background-color': colours.land } },
			{
				id: 'green',
				type: 'fill',
				source,
				'source-layer': 'landuse',
				filter: [
					'in',
					['get', 'kind'],
					[
						'literal',
						[
							'national_park',
							'park',
							'cemetery',
							'nature_reserve',
							'forest',
							'wood',
							'grass',
							'grassland',
							'garden',
							'golf_course',
							'village_green',
							'allotments',
						],
					],
				],
				paint: {
					'fill-color': colours.green,
					'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.3, 11, 1],
				},
			},
			{
				id: 'water',
				type: 'fill',
				source,
				'source-layer': 'water',
				filter: ['==', ['geometry-type'], 'Polygon'],
				paint: { 'fill-color': colours.water },
			},
			{
				id: 'rivers',
				type: 'line',
				source,
				'source-layer': 'water',
				minzoom: 8,
				filter: ['in', ['get', 'kind'], ['literal', ['river', 'stream', 'canal']]],
				paint: { 'line-color': colours.water, 'line-width': byZoom(8, 0.5, 18, 10) },
			},
			{
				id: 'buildings',
				type: 'fill',
				source,
				'source-layer': 'buildings',
				minzoom: 14,
				filter: ['in', ['get', 'kind'], ['literal', ['building', 'building_part']]],
				paint: { 'fill-color': colours.building, 'fill-outline-color': colours.buildingLine },
			},
			{
				id: 'paths',
				type: 'line',
				source,
				'source-layer': 'roads',
				minzoom: 14,
				filter: ['in', ['get', 'kind'], ['literal', ['path', 'other']]],
				paint: {
					'line-color': colours.road,
					'line-width': byZoom(14, 0.5, 20, 6),
					'line-dasharray': [3, 1],
				},
			},
			{
				id: 'rails',
				type: 'line',
				source,
				'source-layer': 'roads',
				minzoom: 11,
				filter: ['==', ['get', 'kind'], 'rail'],
				paint: { 'line-color': colours.rail, 'line-width': byZoom(11, 0.5, 18, 3) },
			},
			{
				id: 'streets',
				type: 'line',
				source,
				'source-layer': 'roads',
				minzoom: 11,
				filter: ['==', ['get', 'kind'], 'minor_road'],
				layout: { 'line-cap': 'round', 'line-join': 'round' },
				paint: { 'line-color': colours.road, 'line-width': byZoom(11, 0.3, 14, 2, 18, 14) },
			},
			{
				id: 'main-roads',
				type: 'line',
				source,
				'source-layer': 'roads',
				filter: ['in', ['get', 'kind'], ['literal', ['major_road', 'highway']]],
				layout: { 'line-cap': 'round', 'line-join': 'round' },
				paint: { 'line-color': colours.road, 'line-width': byZoom(5, 0.5, 12, 3, 18, 22) },
			},
			{
				id: 'borders',
				type: 'line',
				source,
				'source-layer': 'boundaries',
				filter: ['==', ['get', 'kind'], 'country'],
				paint: { 'line-color': colours.border, 'line-width': 1.5, 'line-dasharray': [4, 2] },
			},
			{
				id: 'house-numbers',
				type: 'symbol',
				source,
				'source-layer': 'buildings',
				minzoom: 17,
				filter: ['has', 'addr_housenumber'],
				layout: { ...text, 'text-field': ['get', 'addr_housenumber'], 'text-size': 12 },
				paint: { ...label, 'text-halo-width': 1 },
			},
			{
				id: 'street-names',
				type: 'symbol',
				source,
				'source-layer': 'roads',
				minzoom: 13,
				filter: ['!=', ['get', 'kind'], 'rail'],
				layout: { ...text, 'symbol-placement': 'line', 'text-size': 12 },
				paint: { ...label, 'text-halo-width': 1.5 },
			},
			{
				id: 'districts',
				type: 'symbol',
				source,
				'source-layer': 'places',
				minzoom: 11,
				maxzoom: 16,
				filter: ['in', ['get', 'kind'], ['literal', ['neighbourhood', 'macrohood']]],
				layout: { ...text, 'text-size': 13, 'text-max-width': 8, 'text-padding': 12 },
				paint: { ...label, 'text-halo-width': 1.5 },
			},
			{
				id: 'towns',
				type: 'symbol',
				source,
				'source-layer': 'places',
				maxzoom: 15,
				filter: ['==', ['get', 'kind'], 'locality'],
				layout: {
					...text,
					'symbol-sort-key': ['get', 'min_zoom'],
					'text-size': [
						'interpolate',
						['linear'],
						['zoom'],
						5,
						['case', ['>=', ['get', 'population_rank'], 11], 14, 11],
						12,
						['case', ['>=', ['get', 'population_rank'], 11], 22, 14],
					],
					'text-max-width': 8,
				},
				paint: { ...label, 'text-halo-width': 1.5 },
			},
		],
	};
}
