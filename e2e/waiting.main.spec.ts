import { test } from '@playwright/test';

// Main flows not working yet (docs/testing.md). Gap numbers: docs/backend-gaps.md.
const flows = [
	'M2 review a known building and see it on the building page',
	'M3 find a new address, review it and see it on the building page (waits for G1, G2, G3)',
	'M4 edit a held review so it is published, and delete a review',
	'M5 delete the account with its reviews',
	'M6 find a building and read its scores and reviews (waits for G1, G4)',
];

for (const flow of flows) test.fixme(flow, { tag: '@main' }, () => {});
