/** Adds who connected to us, as each proxy does. The backend decides which entries to trust. */
export function forwardedFor(header: string | null, connectedFrom: string): string {
	return header ? `${header}, ${connectedFrom}` : connectedFrom;
}
