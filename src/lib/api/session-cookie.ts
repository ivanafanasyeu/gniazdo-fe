const SESSION_COOKIE = '__Host-sid';

export function sessionCookie(header: string | null): string | undefined {
	return header
		?.split(';')
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${SESSION_COOKIE}=`));
}
