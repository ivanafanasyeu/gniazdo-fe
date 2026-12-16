const SITE = 'http://site.invalid';

/** Only a path on this site; anything else could send people to a copy of it (open redirect). */
export function safeReturnUrl(value: string | null): string | undefined {
	if (!value?.startsWith('/') || !URL.canParse(value, SITE)) return undefined;
	const url = new URL(value, SITE);
	const path = url.pathname + url.search + url.hash;
	// "/.//evil.example" is on this site until it is resolved again.
	return url.origin === SITE && !path.startsWith('//') ? path : undefined;
}

export function withReturnUrl(path: string, returnUrl: string | undefined): string {
	return returnUrl ? `${path}?${new URLSearchParams({ return_url: returnUrl })}` : path;
}
