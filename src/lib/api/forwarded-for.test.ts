import { expect, it } from 'vitest';

import { forwardedFor } from './forwarded-for.ts';

it('is the connecting address when there is no proxy', () => {
	expect(forwardedFor(null, '203.0.113.7')).toBe('203.0.113.7');
});

it('goes last, so a made-up address never hides the real one', () => {
	expect(forwardedFor('1.1.1.1, 203.0.113.7', '10.0.0.2')).toBe('1.1.1.1, 203.0.113.7, 10.0.0.2');
});
