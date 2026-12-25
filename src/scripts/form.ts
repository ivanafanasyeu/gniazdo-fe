import { type Failure, toFailure } from '@/lib/api/failure.ts';

interface Answer<T> {
	response: Response;
	data?: T;
	error?: unknown;
}

/** The texts are already on the page, so browsers don't download the translations. */
export function handleForm<T>(
	form: HTMLFormElement,
	send: (values: FormData) => Promise<Answer<T>>,
	done: (data: T | undefined) => void,
): void {
	const submit = form.querySelector<HTMLButtonElement>('button[type=submit]');
	const alerts = [...form.querySelectorAll<HTMLElement>('[data-error]')];
	const inputs = [
		...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
	];
	let resets = 0;

	function markFields({ code, fields }: Failure): void {
		for (const input of inputs) {
			const wrong = fields.includes(input.name);
			const errors = form.querySelectorAll<HTMLElement>(`[id^="${input.name}-error"]`);
			const error =
				document.getElementById(`${input.name}-error-${code}`) ??
				document.getElementById(`${input.name}-error`);
			for (const item of errors) item.hidden = !wrong || item !== error;
			input.setAttribute('aria-invalid', String(wrong));
			const hint = document.getElementById(`${input.name}-hint`);
			if (hint) hint.hidden = wrong;
			const description = wrong ? error : hint;
			if (description) input.setAttribute('aria-describedby', description.id);
			else input.removeAttribute('aria-describedby');
		}
	}

	function show(failure: Failure): void {
		const { code, fields } = failure;
		markFields(failure);
		const firstWrong = inputs.find((input) => fields.includes(input.name));
		const alert = firstWrong
			? undefined
			: (alerts.find(({ dataset }) => dataset['error'] === code) ??
				alerts.find(({ dataset }) => dataset['error'] === 'UNKNOWN'));
		for (const item of alerts) item.hidden = item !== alert;
		(firstWrong ?? alert)?.focus();
	}

	// Our own messages instead of the browser's, which follow its language, not the page's.
	form.noValidate = true;
	form.addEventListener('reset', () => {
		resets++;
		markFields({ code: '', fields: [] });
		for (const alert of alerts) alert.hidden = true;
		if (submit) submit.disabled = false;
	});
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (submit?.disabled) return;
		for (const alert of alerts) alert.hidden = true;

		const fields = inputs.filter((input) => !input.validity.valid).map((input) => input.name);
		if (fields.length > 0) return show({ code: 'VALIDATION_FAILED', fields });

		if (submit) submit.disabled = true;
		const resetsBefore = resets;
		let failure: Failure;
		try {
			const { response, data, error } = await send(new FormData(form));
			if (response.ok) return done(data);
			failure = toFailure(error);
		} catch (error) {
			failure = toFailure(error);
		}
		// The answers it was about are gone.
		if (resets !== resetsBefore) return;
		if (submit) submit.disabled = false;
		show(failure);
	});
}
