import { api } from '@/lib/api/client.ts';
import { type Failure, toFailure } from '@/lib/api/failure.ts';
import { hasContactDetails, MAX_DESCRIPTION, readReview } from '@/lib/review-form.ts';

const SUMMARY_LENGTH = 70;

const month = (year: string, number: string) => (year && number ? `${number}.${year}` : '…');

const label = (input: HTMLElement) => input.closest('label')?.textContent?.trim() ?? '';

/** The texts are already on the page, so browsers don't download the translations. */
export function handleReviewForm(form: HTMLFormElement, onSaved: () => void): void {
	const all = <T extends HTMLElement>(selector: string) => [...form.querySelectorAll<T>(selector)];
	const one = <T extends HTMLElement>(selector: string) => form.querySelector<T>(selector);
	const submit = one<HTMLButtonElement>('button[type=submit]');
	const errorList = one('[data-error-list]');
	const alerts = all('[data-alert]');
	let checked = false;

	function showErrors(errors: string[]): void {
		for (const item of all('[data-error]')) {
			item.hidden = !errors.includes(item.dataset['error'] ?? '');
		}
		for (const field of all('[data-field]')) {
			const visible = [...field.querySelectorAll<HTMLElement>('[data-error]')].filter(
				({ hidden }) => !hidden,
			);
			for (const input of field.querySelectorAll('select, textarea, input[type=number]')) {
				input.setAttribute('aria-invalid', String(visible.length > 0));
			}
			const described = field.querySelector('[data-described]') ?? field;
			const hints = [...field.querySelectorAll('[data-hint]'), ...visible];
			if (hints.length > 0) {
				described.setAttribute('aria-describedby', hints.map(({ id }) => id).join(' '));
			} else described.removeAttribute('aria-describedby');
		}
		for (const section of all('details')) {
			const wrong = section.querySelector('[data-error]:not([hidden])') !== null;
			section.toggleAttribute('data-wrong', wrong);
		}
		if (errorList && errors.length === 0) errorList.hidden = true;
	}

	function showFailure({ code, fields }: Failure, status?: number): void {
		showErrors(fields);
		if (fields.length > 0) return showErrorList();
		const name = status === 401 ? 'SIGNED_OUT' : code;
		const alert =
			alerts.find(({ dataset }) => dataset['alert'] === name) ??
			alerts.find(({ dataset }) => dataset['alert'] === 'UNKNOWN');
		if (alert) alert.hidden = false;
		alert?.focus();
	}

	function showErrorList(): void {
		for (const section of all<HTMLDetailsElement>('details[data-wrong]')) section.open = true;
		if (errorList) errorList.hidden = false;
		errorList?.focus();
	}

	const checkedLabels = (name: string) => all(`[name="${name}"]:checked`).map(label);

	function updateSummaries(): void {
		const values = new FormData(form);
		const value = (name: string) => String(values.get(name) ?? '');

		const stay = one('[data-summary=stay]');
		if (stay) {
			const { present = '', floor = '', empty = '' } = stay.dataset;
			const from = month(value('fromYear'), value('fromMonth'));
			const to = values.has('stillHere') ? present : month(value('toYear'), value('toMonth'));
			const parts = [
				...checkedLabels('residentType'),
				from === '…' ? '' : `${from} – ${to}`,
				value('floor') && `${floor} ${value('floor')}`,
				checkedLabels('position').join(', '),
			];
			stay.textContent = parts.filter(Boolean).join(' · ') || empty;
		}

		const ratings = one('[data-summary=ratings]');
		if (ratings) {
			const count = all('[name^="rating."]:checked').length;
			const { some = '', empty = '' } = ratings.dataset;
			ratings.textContent = count > 0 ? some.replace('{count}', String(count)) : empty;
		}

		const text = value('description').trim();
		const description = one('[data-summary=description]');
		if (description) {
			description.textContent =
				text.length > SUMMARY_LENGTH
					? `${text.slice(0, SUMMARY_LENGTH)}…`
					: text || (description.dataset['empty'] ?? '');
		}
		const count = one('[data-count]');
		if (count) count.textContent = `${text.length} / ${MAX_DESCRIPTION}`;
		const warning = one('[data-contact-warning]');
		if (warning) warning.hidden = !hasContactDetails(text);

		const end = one('[data-lived-to]');
		if (end) end.hidden = values.has('stillHere');
		for (const button of all('[data-clear]')) {
			button.hidden = !one(`[name="${button.dataset['clear']}"]:checked`);
		}
	}

	function update(): void {
		updateSummaries();
		if (checked) showErrors(readReview(new FormData(form)).errors);
	}

	form.addEventListener('input', update);
	for (const button of all('[data-clear]')) {
		button.addEventListener('click', () => {
			const choices = all<HTMLInputElement>(`[name="${button.dataset['clear']}"]`);
			for (const choice of choices) choice.checked = false;
			choices[0]?.focus();
			update();
		});
	}
	for (const button of all('[data-next]')) {
		button.addEventListener('click', () => {
			const section = button.closest('details');
			const next = section?.nextElementSibling;
			if (!section || !(next instanceof HTMLDetailsElement)) return;
			section.open = false;
			next.open = true;
			next.querySelector('summary')?.focus();
		});
	}
	for (const link of all<HTMLAnchorElement>('[data-error-list] a')) {
		link.addEventListener('click', (event) => {
			const target = document.getElementById(link.hash.slice(1));
			if (!target) return;
			event.preventDefault();
			const section = target.closest('details');
			if (section) section.open = true;
			target.focus();
		});
	}

	// Our own messages instead of the browser's, which follow its language, not the page's.
	form.noValidate = true;
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!submit || submit.disabled) return;
		for (const alert of alerts) alert.hidden = true;

		checked = true;
		const { review, errors } = readReview(new FormData(form));
		showErrors(errors);
		if (errors.length > 0) return showErrorList();

		submit.disabled = true;
		const { review: id, building = '{}', next = '/' } = form.dataset;
		try {
			const { data, error, response } = id
				? await api.PUT('/api/reviews/{id}', { params: { path: { id } }, body: review })
				: await api.POST('/api/reviews', { body: { ...review, building: JSON.parse(building) } });
			if (data) {
				onSaved();
				return location.assign(next.replace('{id}', data.id));
			}
			showFailure(toFailure(error), response.status);
		} catch (error) {
			showFailure(toFailure(error));
		}
		submit.disabled = false;
	});

	// The browser may have kept the answers of an earlier visit.
	updateSummaries();
	addEventListener('pageshow', updateSummaries);
}
