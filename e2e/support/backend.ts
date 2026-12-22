import { execFileSync } from 'node:child_process';
import { randomInt, randomUUID } from 'node:crypto';

import { type APIRequestContext, expect, request as playwrightRequest } from '@playwright/test';

import type { components } from '../../src/lib/api/schema.d.ts';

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
	const link = await linkInNewest(request, email);
	if (!link) throw new Error('No link in the mail');
	return link;
}

async function linkInNewest(request: APIRequestContext, email: string) {
	const [newest] = await mailsTo(request, email);
	if (!newest) return undefined;
	const mail = await (await request.get(`${MAILPIT}/api/v1/message/${newest.ID}`)).json();
	return /https?:\/\/\S+/.exec(mail.Text)?.[0];
}

export const mailCount = async (request: APIRequestContext, email: string) =>
	(await mailsTo(request, email)).length;

export async function requestReset(request: APIRequestContext, email: string) {
	const response = await request.post('/api/auth/forgot-password', { data: { email } });
	expect(response.status()).toBe(204);
}

/** Whether the address was confirmed changes how many mails came before it. */
export async function resetLink(request: APIRequestContext, email: string) {
	let link: string | undefined;
	await expect
		.poll(async () => (link = await linkInNewest(request, email)))
		.toContain('/reset-password?token=');
	if (!link) throw new Error('No link in the mail');
	return link;
}

/** A building nobody has reviewed yet, as the fake address lookup knows it (../stack/photon.ts). */
export function newBuilding() {
	// All the same length, so one isn't the beginning of another when searching.
	const number = randomInt(100_000, 400_000);
	return {
		source: 'osm' as const,
		externalId: `W${number}`,
		location: { lat: 50 + number / 100_000, lng: 19 },
	};
}

type Review = components['schemas']['Review'];
type NewReview = components['schemas']['CreateReviewRequest'];

/** One review per person and building: use a context of its own for every review of a building. */
export async function postReview(
	request: APIRequestContext,
	review: Partial<NewReview> & Pick<NewReview, 'building'>,
): Promise<Review> {
	const response = await request.post('/api/reviews', {
		data: {
			residentType: 'tenant',
			livedFrom: '2022-09',
			floor: 1,
			ratings: { comfort: 4 },
			...review,
		},
	});
	expect(response.status()).toBe(201);
	return response.json();
}

export async function postReviewAsSomeoneElse(
	baseURL: string | undefined,
	review: Parameters<typeof postReview>[1],
): Promise<Review> {
	const request = await playwrightRequest.newContext({ baseURL: baseURL ?? '' });
	try {
		await signUp(request, { verified: true });
		return await postReview(request, review);
	} finally {
		await request.dispose();
	}
}

/** Straight in the database: only moderators can do this, and they have no endpoint yet. */
export function removeAsModerator({ id }: Review) {
	const sql = `update reviews set status = 'removed' where id = '${id}'`;
	const psql = ['psql', '-U', 'e2e', '-d', 'e2e', '-v', 'ON_ERROR_STOP=1', '-c', sql];
	execFileSync('docker', ['compose', '-f', 'e2e/stack/compose.yml', 'exec', '-T', 'db', ...psql]);
}

/** Without the postcode and city, as people type it. */
export const addressOf = ({ externalId }: ReturnType<typeof newBuilding>) =>
	`Przykładowa ${externalId.slice(1)}`;
