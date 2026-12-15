import { describe, expect, it } from 'vitest';

import { toFailure } from './failure.ts';

describe('toFailure', () => {
	it('takes the code', () => {
		expect(toFailure({ statusCode: 409, code: 'EMAIL_TAKEN' })).toEqual({
			code: 'EMAIL_TAKEN',
			fields: [],
		});
	});

	it('takes the first part of each wrong field, once', () => {
		const details = [
			{ path: 'email', message: '' },
			{ path: 'ratings.comfort', message: '' },
			{ path: 'ratings.parking', message: '' },
		];
		expect(toFailure({ code: 'VALIDATION_FAILED', details }).fields).toEqual(['email', 'ratings']);
	});

	it.each([undefined, null, '', '<html>Bad gateway</html>', {}, { code: 5, details: 'x' }])(
		'copes with %j',
		(body) => {
			expect(toFailure(body)).toEqual({ code: 'UNKNOWN', fields: [] });
		},
	);
});
