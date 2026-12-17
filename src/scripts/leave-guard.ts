import { connectDialog } from '@/scripts/dialog.ts';

/** Compared with the page as it was sent, because the browser may restore earlier answers. */
function isChanged(form: HTMLFormElement): boolean {
	return [...form.elements].some((field) => {
		if (field instanceof HTMLSelectElement) {
			const sent = [...field.options].findIndex((option) => option.defaultSelected);
			return field.selectedIndex !== Math.max(sent, 0);
		}
		if (field instanceof HTMLTextAreaElement) return field.value !== field.defaultValue;
		if (!(field instanceof HTMLInputElement)) return false;
		return field.type === 'checkbox' || field.type === 'radio'
			? field.checked !== field.defaultChecked
			: field.value !== field.defaultValue;
	});
}

/** Returns a function to call once the answers are saved. */
export function guardAnswers(form: HTMLFormElement, dialog: HTMLDialogElement): () => void {
	let saved = false;
	let leaving = false;
	let destination = '';
	const isUnsaved = () => !saved && !leaving && isChanged(form);

	function ask(event: Event, href: string): void {
		if (!isUnsaved()) return;
		event.preventDefault();
		destination = href;
		dialog.showModal();
	}

	connectDialog(dialog);
	dialog.querySelector('[data-leave]')?.addEventListener('click', () => {
		leaving = true;
		dialog.close();
		location.assign(destination);
	});

	document.addEventListener('click', (event) => {
		if (event.defaultPrevented || !(event.target instanceof Element)) return;
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		const link = event.target.closest<HTMLAnchorElement>('a[href]');
		if (!link || link.target === '_blank') return;
		const samePage = link.pathname === location.pathname && link.search === location.search;
		if (link.hash && link.origin === location.origin && samePage) return;
		ask(event, link.href);
	});
	document.addEventListener('language-change', (event) => {
		if (event instanceof CustomEvent) ask(event, event.detail);
	});

	// Closing, reloading and going back: browsers allow only their own message here.
	addEventListener('beforeunload', (event) => {
		if (isUnsaved()) event.preventDefault();
	});

	form.addEventListener('input', () => {
		saved = false;
	});
	addEventListener('pageshow', () => {
		leaving = false;
	});

	return () => {
		saved = true;
	};
}
