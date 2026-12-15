export interface Failure {
	code: string;
	fields: string[];
}

/** Takes `unknown`: a proxy in between may answer with something that isn't our error body. */
export function toFailure(error: unknown): Failure {
	const body = typeof error === 'object' && error !== null ? error : {};
	const code = 'code' in body && typeof body.code === 'string' ? body.code : 'UNKNOWN';
	const details: unknown[] = 'details' in body && Array.isArray(body.details) ? body.details : [];
	const fields = details.flatMap((detail) =>
		typeof detail === 'object' && detail && 'path' in detail && typeof detail.path === 'string'
			? detail.path.split('.').slice(0, 1)
			: [],
	);
	return { code, fields: [...new Set(fields)] };
}
