import {
	addProtocol,
	type LngLatBoundsLike,
	Map as BaseMap,
	Marker,
	setWorkerUrl,
} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { PMTiles, Protocol } from 'pmtiles';

import { api } from '@/lib/api/client.ts';
import type { components } from '@/lib/api/schema.d.ts';
import { mapStyle } from '@/lib/map-style.ts';
import { COUNTRY, isCovered, MAP_FILE, type Place, visibleArea } from '@/lib/map.ts';
import { ratingLevel } from '@/lib/ratings.ts';
import { splitAddress } from '@/lib/search.ts';

type Building = components['schemas']['MapBuilding'];
type Group = components['schemas']['MapGroup'];
type Note = 'missing' | 'empty' | 'failed' | 'noLocation' | 'outside';
type Texts = Record<'label' | 'group' | Intl.LDMLPluralRule, string>;

const AREA_ZOOM = 14;
/** Dragging and zooming come in bursts, and the API limits how often it can be asked. */
const PAUSE_MS = 250;

const lngLat = ({ lng, lat }: Place): [number, number] => [lng, lat];

function find<E extends HTMLElement = HTMLElement>(root: ParentNode, selector: string): E {
	const element = root.querySelector<E>(selector);
	if (!element) throw new Error(`The map page has no ${selector}`);
	return element;
}

/** MapLibre draws labels itself, so every alphabet must be loaded before it starts. */
async function loadFont(): Promise<string> {
	const style = getComputedStyle(document.documentElement);
	const font = style.getPropertyValue('--font-inter').split(',')[0]?.replaceAll(/["']/g, '').trim();
	if (!font) return 'sans-serif';
	await document.fonts.load(`16px "${font}"`, 'aąłяў').catch(() => undefined);
	return font;
}

function readColours() {
	const style = getComputedStyle(document.documentElement);
	const colour = (token: string) => style.getPropertyValue(token).trim();
	return {
		land: colour('--map-land'),
		green: colour('--map-green'),
		water: colour('--map-water'),
		road: colour('--card'),
		rail: colour('--border'),
		building: colour('--map-building'),
		buildingLine: colour('--map-building-line'),
		border: colour('--input'),
		text: colour('--muted-foreground'),
		halo: colour('--card'),
	};
}

async function openBaseMap(container: HTMLElement, label: string): Promise<BaseMap> {
	const file = new PMTiles(new URL(MAP_FILE, location.origin).href);
	const [font] = await Promise.all([loadFont(), file.getHeader()]);
	const protocol = new Protocol();
	protocol.add(file);
	addProtocol('pmtiles', protocol.tile);
	// MapLibre's own way of finding its worker breaks when the script is bundled.
	setWorkerUrl(new URL(workerUrl, location.origin).href);

	const map = new BaseMap({
		container,
		style: mapStyle(file.source.getKey(), document.documentElement.lang, font, readColours()),
		bounds: COUNTRY,
		minZoom: 4,
		maxZoom: 19,
		renderWorldCopies: false,
		dragRotate: false,
		touchPitch: false,
		attributionControl: false,
		locale: { 'Map.Title': label },
	});
	map.touchZoomRotate.disableRotation();
	map.keyboard.disableRotation();
	await map.once('style.load');
	return map;
}

export async function startMap(root: HTMLElement): Promise<void> {
	const texts = JSON.parse(root.dataset['texts'] ?? '{}') as Texts;
	const { lang } = document.documentElement;
	const plural = new Intl.PluralRules(lang);
	const scores = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
	});
	const panel = find(root, '[data-selected]');
	const notes = [...root.querySelectorAll<HTMLElement>('[data-note]')];

	let explored = false;
	for (const type of ['pointerdown', 'keydown', 'wheel']) {
		root.addEventListener(type, () => (explored = true), { once: true, passive: true });
	}

	const map = await openBaseMap(find(root, '[data-canvas]'), texts.label);
	const markers = new Map<string, Marker>();
	let selected: string | undefined;
	let locationMarker: Marker | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let request: AbortController | undefined;

	function showNote(shown: Note): void {
		for (const note of notes) note.hidden = note.dataset['note'] !== shown;
	}

	function createMarker(template: string, place: Place): Marker {
		const { content } = find<HTMLTemplateElement>(root, `template[${template}]`);
		const element = document.importNode(content, true).firstElementChild as HTMLElement;
		return new Marker({ element }).setLngLat(lngLat(place));
	}

	function select(building: Building | undefined): void {
		if (selected) markers.get(selected)?.getElement().setAttribute('aria-pressed', 'false');
		selected = building?.id;
		panel.hidden = !building;
		if (!building) return;

		const marker = markers.get(building.id)?.getElement();
		marker?.setAttribute('aria-pressed', 'true');
		const [street, city] = splitAddress(building.address);
		find(panel, '[data-street]').textContent = street;
		find(panel, '[data-city]').textContent = city;
		find(panel, '[data-score]').textContent = scores.format(building.score);
		find(panel, '[data-count]').textContent =
			`${building.reviewCount} ${texts[plural.select(building.reviewCount)]}`;
		find<HTMLAnchorElement>(panel, '[data-link]').href =
			`${root.dataset['buildings']}${building.id}`;
		find(panel, '[data-street]').focus({ preventScroll: true });
		panel.scrollIntoView({ block: 'nearest' });

		if (!marker) return;
		const covered = panel.getBoundingClientRect();
		const { left, right, top, bottom } = marker.getBoundingClientRect();
		const hidden =
			left < covered.right && right > covered.left && top < covered.bottom && bottom > covered.top;
		if (hidden) map.easeTo({ center: lngLat(building.location) });
	}

	function deselect(): void {
		const marker = selected && markers.get(selected)?.getElement();
		select(undefined);
		(marker || map.getCanvas()).focus({ preventScroll: true });
	}

	function addBuilding(building: Building): Marker {
		const marker = createMarker('data-building-marker', building.location);
		const element = marker.getElement();
		const score = scores.format(building.score);
		element.textContent = score;
		element.dataset['level'] = ratingLevel(building.score);
		element.ariaLabel = `${splitAddress(building.address)[0]}, ${score} / 5`;
		element.ariaPressed = `${building.id === selected}`;
		element.addEventListener('click', () => select(building));
		return marker;
	}

	function addGroup({ location: place, count, bounds }: Group): Marker {
		const marker = createMarker('data-group-marker', place);
		const element = marker.getElement();
		find(element, 'span').textContent = `${count}`;
		element.ariaLabel = texts.group.replace('{count}', `${count}`);
		element.addEventListener('click', () => {
			const camera = map.cameraForBounds(bounds as LngLatBoundsLike, { padding: 64 });
			// At least one step closer, or a group of neighbours would never open.
			const zoom = Math.max(camera?.zoom ?? 0, map.getZoom() + 1);
			map.easeTo({ center: camera?.center ?? lngLat(place), zoom });
		});
		return marker;
	}

	/** Markers that stay are kept, so the one with the keyboard focus doesn't lose it. */
	function showMarkers(items: (Building | Group)[]): void {
		const found = new Map(
			items.map((item) => [item.type === 'building' ? item.id : JSON.stringify(item), item]),
		);
		for (const [key, marker] of markers) {
			if (found.has(key)) continue;
			const hadFocus = marker.getElement() === document.activeElement;
			marker.remove();
			markers.delete(key);
			if (hadFocus) map.getCanvas().focus({ preventScroll: true });
		}
		for (const [key, item] of found) {
			if (markers.has(key)) continue;
			const marker = item.type === 'building' ? addBuilding(item) : addGroup(item);
			markers.set(key, marker.addTo(map));
		}
	}

	async function load(): Promise<void> {
		request?.abort();
		request = new AbortController();
		const { signal } = request;
		const query = visibleArea(map.getBounds().toArray().flat(), map.getZoom());
		const { data } = await api
			.GET('/api/map/buildings', { params: { query }, signal })
			.catch(() => ({ data: undefined }));
		if (signal.aborted) return;
		if (!data) return showNote('failed');
		showMarkers(data.items);
		showNote(data.items.length > 0 ? 'missing' : 'empty');
	}

	function showLocation(place: Place): void {
		locationMarker ??= createMarker('data-location-marker', place).addTo(map);
		locationMarker.setLngLat(lngLat(place));
		map.jumpTo({ center: lngLat(place), zoom: AREA_ZOOM });
	}

	/** The position stays in the browser: it only moves the map (docs/design.md). */
	function locate(asked: boolean): void {
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				const place = { lat: coords.latitude, lng: coords.longitude };
				if (!isCovered(place)) {
					if (asked) showNote('outside');
				} else if (asked || !explored) showLocation(place);
			},
			() => {
				if (asked) showNote('noLocation');
			},
			{ timeout: 10_000, maximumAge: 5 * 60_000 },
		);
	}

	map.on('moveend', () => {
		clearTimeout(timer);
		timer = setTimeout(() => void load(), PAUSE_MS);
	});
	find(root, '[data-zoom-in]').addEventListener('click', () => map.zoomIn());
	find(root, '[data-zoom-out]').addEventListener('click', () => map.zoomOut());
	find(root, '[data-near-me]').addEventListener('click', () => locate(true));
	find(root, '[data-retry]').addEventListener('click', () => void load());
	find(panel, '[data-close]').addEventListener('click', deselect);
	root.addEventListener('keydown', ({ key }) => {
		if (key === 'Escape' && selected) deselect();
	});

	find(root, '[data-loading]').hidden = true;
	for (const part of root.querySelectorAll<HTMLElement>('[data-ready]')) part.hidden = false;
	void load();
	locate(false);
}
