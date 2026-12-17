import { expect, it } from 'vitest';

import { ratingLevel } from './ratings.ts';

it.each([
	[5, 'good'],
	[4, 'good'],
	[3.9, 'mid'],
	[3, 'mid'],
	[2.9, 'low'],
	[1, 'low'],
])('rates %d as %s', (score, level) => {
	expect(ratingLevel(score)).toBe(level);
});
