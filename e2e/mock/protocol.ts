export interface Answer {
	method: string;
	/** An API path; `{name}` stands for any one segment. */
	path: string;
	query?: Record<string, string>;
	status: number;
	body?: unknown;
	headers?: Record<string, string>;
	/** Used up after this many calls. Unlimited if left out. */
	times?: number;
	/** Added once this answer is used. */
	after?: Answer[];
}

export interface Recorded {
	method: string;
	path: string;
	query: Record<string, string>;
	body: unknown;
	forwardedFor: string | undefined;
	answered: boolean;
}
