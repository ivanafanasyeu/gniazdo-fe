import { createServer } from 'node:http';

// Stands in for Photon, the address lookup. Invented buildings: any OSM id on Przykładowa street
// exists, so every test can have a building of its own.
createServer((request, response) => {
	const url = new URL(request.url ?? '/', 'http://photon');
	const lat = Number(url.searchParams.get('lat'));
	const lon = Number(url.searchParams.get('lon'));
	response.setHeader('Content-Type', 'application/json');
	if (url.pathname !== '/reverse') {
		response.writeHead(404).end('{}');
		return;
	}
	const number = Math.round((lat - 50) * 100_000);
	response.end(
		JSON.stringify({
			type: 'FeatureCollection',
			features: [
				{
					type: 'Feature',
					geometry: { type: 'Point', coordinates: [lon, lat] },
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
				},
			],
		}),
	);
}).listen(2322);
