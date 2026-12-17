import { expect, it } from 'vitest';

import { found } from './found.ts';

const answer = (status: number, data?: string) => ({
	...(data !== undefined && { data }),
	response: new Response(null, { status }),
});

it('returns the data', () => {
	expect(found(answer(200, 'building'))).toBe('building');
});

it.each([400, 404])('returns nothing on %i', (status) => {
	expect(found(answer(status))).toBeUndefined();
});

it.each([401, 429, 500, 503])('fails on %i', (status) => {
	expect(() => found(answer(status))).toThrow(`${status}`);
});
