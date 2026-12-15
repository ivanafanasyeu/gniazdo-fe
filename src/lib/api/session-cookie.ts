const SESSION_COOKIE = '__Host-sid';

/** Only the session cookie is passed on; the backend has no use for the others. */
export function sessionCookie(header: string | null): string | undefined {
	return header
		?.split(';')
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${SESSION_COOKIE}=`));
}
