interface Answer<T> {
	data?: T;
	response: Response;
}

/** `undefined` when there is no such thing: a malformed id or cursor (400) counts too. */
export function found<T>({ data, response }: Answer<T>): T | undefined {
	if (data !== undefined) return data;
	if (response.status === 404 || response.status === 400) return undefined;
	throw new Error(`The backend answered ${response.status}`);
}
