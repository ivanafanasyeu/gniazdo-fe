import { type Failure, toFailure } from '@/lib/api/failure.ts';

interface Answer {
	response: Response;
	error?: unknown;
}

/** For a button that isn't a form. Other failures show the page's `[data-action-error]`. */
export async function runAction(
	button: HTMLButtonElement,
	send: () => Promise<Answer>,
	done: () => void,
	onFailure: (failure: Failure) => boolean = () => false,
): Promise<void> {
	const alert = document.querySelector<HTMLElement>('[data-action-error]');
	if (alert) alert.hidden = true;
	button.disabled = true;
	try {
		const { response, error } = await send();
		if (response.ok) return done();
		// Signed out meanwhile: the server sends the visitor to the login page.
		if (response.status === 401) return location.reload();
		if (onFailure(toFailure(error))) return;
	} catch {
		// No connection: the same message as for other failures.
	}
	button.disabled = false;
	if (alert) alert.hidden = false;
}
