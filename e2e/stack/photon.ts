import { createServer } from 'node:http';

// Stands in for Photon, the address lookup. Invented buildings: any number on Przykładowa street
// exists, so every test can have a building of its own. "Awaria" and longitude 99 are an outage.
const feature = (number: number) => ({
	type: 'Feature',
	geometry: { type: 'Point', coordinates: [19, 50 + number / 100_000] },
	properties: {
		osm_type: 'W',
		osm_id: number,
		osm_key: 'building',
		housenumber: String(number),
		street: 'Przykładowa',
		city: 'Przykładowo',
		postcode: '00-000',
		countrycode: 'PL',
	},
});

function search(query: string): number[] {
	if (!query.toLowerCase().startsWith('przyk')) return [];
	const number = Number(/\d+/.exec(query)?.[0] ?? 0);
	return number > 0 ? [number] : [1, 2, 3];
}

createServer((request, response) => {
	const { pathname, searchParams } = new URL(request.url ?? '/', 'http://photon');
	const query = searchParams.get('q') ?? '';
	const numbers =
		pathname === '/api'
			? search(query)
			: pathname === '/reverse'
				? [Math.round((Number(searchParams.get('lat')) - 50) * 100_000)]
				: undefined;
	const outage = query.startsWith('awaria') || searchParams.get('lon') === '99';
	response.setHeader('Content-Type', 'application/json');
	if (!numbers || outage) {
		response.writeHead(outage ? 500 : 404).end('{}');
		return;
	}
	response.end(JSON.stringify({ type: 'FeatureCollection', features: numbers.map(feature) }));
}).listen(2322);
