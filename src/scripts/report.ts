import { isLocale } from '@/i18n/locales.ts';
import { api } from '@/lib/api/client.ts';
import type { components } from '@/lib/api/schema.d.ts';
import { connectDialog } from '@/scripts/dialog.ts';
import { handleForm } from '@/scripts/form.ts';

type Report = components['schemas']['CreateReportRequest'];

const MAX_DETAILS = 2000;

const text = (values: FormData, name: string) => String(values.get(name) ?? '').trim();

export function handleReports(dialog: HTMLDialogElement): void {
	const form = dialog.querySelector('form');
	const details = dialog.querySelector('textarea');
	const done = dialog.querySelector<HTMLElement>('[data-done]');
	const emailed = dialog.querySelector<HTMLElement>('[data-emailed]');
	if (!form || !details || !done || !emailed) return;
	const signedIn = dialog.hasAttribute('data-signed-in');
	let reviewId = '';
	let sent = { reviewId, withEmail: false };

	function checkDetails(): void {
		const { length } = details!.value.trim();
		const missing = length === 0 && new FormData(form!).get('reason') === 'other';
		// Never shown: the form has its own messages.
		details!.setCustomValidity(missing || length > MAX_DETAILS ? 'invalid' : '');
	}

	connectDialog(dialog);
	// On the document, because more reviews can be added to the list.
	document.addEventListener('click', ({ target }) => {
		const button = target instanceof Element && target.closest<HTMLElement>('[data-report]');
		if (!button) return;
		reviewId = button.dataset['report'] ?? '';
		dialog.showModal();
	});
	dialog.addEventListener('close', () => {
		form.reset();
		details.setCustomValidity('');
		form.hidden = false;
		done.hidden = true;
	});
	form.addEventListener('input', checkDetails);

	handleForm(
		form,
		(values) => {
			const email = text(values, 'email');
			const about = text(values, 'details');
			const language = document.documentElement.lang;
			sent = { reviewId, withEmail: signedIn || email !== '' };
			return api.POST('/api/reviews/{id}/reports', {
				params: { path: { id: reviewId } },
				body: {
					reason: text(values, 'reason') as Report['reason'],
					...(about && { details: about }),
					...(email && { email }),
					...(isLocale(language) && { language }),
					goodFaith: true,
				},
			});
		},
		() => {
			// Closed meanwhile, and maybe opened for another review.
			if (!dialog.open || sent.reviewId !== reviewId) return;
			form.hidden = true;
			emailed.hidden = !sent.withEmail;
			done.hidden = false;
			done.querySelector('h2')?.focus();
		},
	);
}
