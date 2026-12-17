import type { components } from './api/schema.d.ts';
import { ratingKeys } from './ratings.ts';

type Review = components['schemas']['UpdateReviewRequest'];

export const MAX_FLOOR = 100;
export const MAX_DESCRIPTION = 3000;

/** The first word of each is the field's name in the API, so the backend's errors fit in too. */
export const reviewErrors = [
	'residentType',
	'livedFrom',
	'livedFromFuture',
	'livedTo',
	'livedToOrder',
	'livedToFuture',
	'floor',
	'ratings',
	'description',
] as const;
export type ReviewError = (typeof reviewErrors)[number];

const text = (values: FormData, name: string) => String(values.get(name) ?? '');

function month(values: FormData, name: 'from' | 'to'): string | undefined {
	const [year, number] = [text(values, `${name}Year`), text(values, `${name}Month`)];
	return year && number ? `${year}-${number}` : undefined;
}

export function readReview(
	values: FormData,
	today = new Date(),
): { review: Review; errors: ReviewError[] } {
	const errors: ReviewError[] = [];
	const latest = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

	const residentType = text(values, 'residentType');
	if (!residentType) errors.push('residentType');

	const livedFrom = month(values, 'from');
	if (!livedFrom) errors.push('livedFrom');
	else if (livedFrom > latest) errors.push('livedFromFuture');

	const stillHere = values.has('stillHere');
	const livedTo = stillHere ? null : month(values, 'to');
	if (livedTo === undefined) errors.push('livedTo');
	else if (livedTo && livedTo > latest) errors.push('livedToFuture');
	else if (livedTo && livedFrom && livedTo < livedFrom) errors.push('livedToOrder');

	const floor = text(values, 'floor').trim();
	if (!/^\d+$/.test(floor) || Number(floor) > MAX_FLOOR) errors.push('floor');

	const ratings: Review['ratings'] = {};
	for (const key of ratingKeys) {
		const value = text(values, `rating.${key}`);
		if (value) ratings[key] = Number(value);
	}
	if (Object.keys(ratings).length === 0) errors.push('ratings');

	const description = text(values, 'description').trim();
	if (description.length > MAX_DESCRIPTION) errors.push('description');

	return {
		errors,
		review: {
			residentType: residentType as Review['residentType'],
			livedFrom: livedFrom ?? '',
			livedTo: livedTo ?? null,
			floor: Number(floor),
			position: values.getAll('position') as NonNullable<Review['position']>,
			description: description || null,
			ratings,
		},
	};
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
const PHONE = /(?:\d[\s()\-–]{0,2}){9,}/;

/** Only for a warning while typing, so rougher than the backend, which decides. */
export function hasContactDetails(value: string): boolean {
	return EMAIL.test(value) || PHONE.test(value);
}
