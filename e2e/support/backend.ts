import { randomInt, randomUUID } from 'node:crypto';

import { type APIRequestContext, expect } from '@playwright/test';

export const PASSWORD = 'correct horse battery';
const MAILPIT = 'http://localhost:8929';

export const newEmail = () => `user-${randomUUID()}@example.com`;

/** Signs the context in too: the session cookie is kept. Use `page.request` to sign the page in. */
export async function signUp(
	request: APIRequestContext,
	{ email = newEmail(), language = 'en', verified = false } = {},
) {
	const response = await request.post('/api/auth/sign-up', {
		data: { email, password: PASSWORD, language },
	});
	expect(response.status()).toBe(201);
	if (verified) {
		const token = new URL(await verificationLink(request, email)).searchParams.get('token');
		const answer = await request.post('/api/auth/verify-email', { data: { token } });
		expect(answer.status()).toBe(204);
	}
	return { email, password: PASSWORD };
}

async function mailsTo(request: APIRequestContext, email: string): Promise<{ ID: string }[]> {
	const response = await request.get(`${MAILPIT}/api/v1/search`, {
		params: { query: `to:"${email}"` },
	});
	return (await response.json()).messages;
}

export const verificationLink = newestLink;

/** The second mail: the first one confirmed the address. */
export const deletionLink = (request: APIRequestContext, email: string) =>
	newestLink(request, email, 2);

async function newestLink(request: APIRequestContext, email: string, count = 1) {
	await expect.poll(async () => (await mailsTo(request, email)).length).toBe(count);
	const [newest] = await mailsTo(request, email);
	const mail = await (await request.get(`${MAILPIT}/api/v1/message/${newest?.ID}`)).json();
	const link = /https?:\/\/\S+/.exec(mail.Text)?.[0];
	if (!link) throw new Error('No link in the mail');
	return link;
}

/** A building nobody has reviewed yet, as the fake address lookup knows it (../stack/photon.ts). */
export function newBuilding() {
	const number = randomInt(1, 400_000);
	return {
		source: 'osm',
		externalId: `W${number}`,
		location: { lat: 50 + number / 100_000, lng: 19 },
	};
}

/** Needs a signed-in user with a confirmed address. */
export async function createReview(request: APIRequestContext, description = 'Warm in winter.') {
	const response = await request.post('/api/reviews', {
		data: {
			building: newBuilding(),
			residentType: 'tenant',
			livedFrom: '2024-03',
			floor: 2,
			description,
			ratings: { comfort: 4 },
		},
	});
	expect(response.status()).toBe(201);
	return response.json();
}
