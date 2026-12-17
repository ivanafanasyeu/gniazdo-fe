export function connectDialog(dialog: HTMLDialogElement): void {
	for (const button of document.querySelectorAll(`[data-opens="${dialog.id}"]`)) {
		button.addEventListener('click', () => dialog.showModal());
	}
	dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
}
