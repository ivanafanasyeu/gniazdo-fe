import { describe, expect, it } from 'vitest';

import { hasContactDetails, readReview } from './review-form.ts';

const today = new Date(2026, 11, 16);
const filledIn = {
	residentType: 'tenant',
	fromMonth: '09',
	fromYear: '2022',
	toMonth: '06',
	toYear: '2025',
	floor: '3',
	'rating.comfort': '4',
	description: ' Quiet. ',
};

function read(changes: Record<string, string | undefined> = {}) {
	const values = new FormData();
	for (const [name, value] of Object.entries({ ...filledIn, ...changes })) {
		if (value !== undefined) values.append(name, value);
	}
	return readReview(values, today);
}

describe('readReview', () => {
	it('turns the form into a review', () => {
		const values = new FormData();
		for (const [name, value] of Object.entries(filledIn)) values.append(name, value);
		values.append('position', 's');
		values.append('position', 'w');
		expect(readReview(values, today)).toEqual({
			errors: [],
			review: {
				residentType: 'tenant',
				livedFrom: '2022-09',
				livedTo: '2025-06',
				floor: 3,
				position: ['s', 'w'],
				description: 'Quiet.',
				ratings: { comfort: 4 },
			},
		});
	});

	it('ignores the end date of someone who still lives there', () => {
		const { review, errors } = read({ stillHere: 'on', toYear: '1999' });
		expect(errors).toEqual([]);
		expect(review.livedTo).toBeNull();
	});

	it('sends no description when it is empty', () => {
		expect(read({ description: '  ' }).review.description).toBeNull();
	});

	it.each([
		[{ residentType: undefined }, 'residentType'],
		[{ fromMonth: '' }, 'livedFrom'],
		[{ fromMonth: '01', fromYear: '2027', stillHere: 'on' }, 'livedFromFuture'],
		[{ toYear: '' }, 'livedTo'],
		[{ toYear: '2021' }, 'livedToOrder'],
		[{ toYear: '2027' }, 'livedToFuture'],
		[{ floor: '' }, 'floor'],
		[{ floor: '101' }, 'floor'],
		[{ floor: '-1' }, 'floor'],
		[{ floor: '1.5' }, 'floor'],
		[{ 'rating.comfort': undefined }, 'ratings'],
		[{ description: 'x'.repeat(3001) }, 'description'],
	])('%j is an error in %s', (changes, error) => {
		expect(read(changes).errors).toEqual([error]);
	});

	it('accepts the current month and floor 0', () => {
		expect(read({ toMonth: '12', toYear: '2026', floor: '0' }).errors).toEqual([]);
	});
});

describe('hasContactDetails', () => {
	it.each(['anna@example.com', 'tel. 501 234 567', '+48 22 123-45-67', '+375 29 123 45 67'])(
		'finds %s',
		(text) => expect(hasContactDetails(`Write: ${text}.`)).toBe(true),
	);

	it.each(['', 'Built in 2019, 12 floors', 'Rent 2500-3000 zł', '24/7 @ the desk'])(
		'leaves "%s" alone',
		(text) => expect(hasContactDetails(text)).toBe(false),
	);
});
