export function connectDialog(dialog: HTMLDialogElement): void {
	for (const button of document.querySelectorAll(`[data-opens="${dialog.id}"]`)) {
		button.addEventListener('click', () => dialog.showModal());
	}
	for (const button of dialog.querySelectorAll('[data-close]')) {
		button.addEventListener('click', () => dialog.close());
	}
}
