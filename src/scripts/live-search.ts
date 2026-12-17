// The public address lookup allows one request per second.
const PAUSE_MS = 500;

/** Shows the page's own results for the new text, so browsers don't download the translations. */
export function handleLiveSearch(form: HTMLFormElement): void {
	const input = form.querySelector<HTMLInputElement>('input[type=search]');
	const status = document.querySelector('[data-search-status]');
	const results = document.querySelector('[data-search-results]');
	if (!input || !status || !results) return;

	const minimum = Number(form.dataset['liveSearch']);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let request: AbortController | undefined;

	function clear(): void {
		status?.replaceChildren();
		results?.replaceChildren();
	}

	async function search(query: string): Promise<void> {
		request = new AbortController();
		const { signal } = request;
		const url = `${form.action}?${new URLSearchParams({ q: query })}`;
		try {
			const response = await fetch(url, { signal });
			const page = new DOMParser().parseFromString(await response.text(), 'text/html');
			const found = page.querySelector('[data-search-results]');
			// Signed out meanwhile, or an error page.
			if (!found) return location.assign(url);
			status?.replaceChildren(page.querySelector('[data-search-status]')?.textContent.trim() ?? '');
			results?.replaceChildren(...found.children);
			const languages = page.querySelector('[data-language]');
			if (languages) document.querySelector('[data-language]')?.replaceWith(languages);
			history.replaceState(null, '', url);
		} catch {
			if (!signal.aborted) clear();
		}
	}

	input.addEventListener('input', () => {
		clearTimeout(timer);
		request?.abort();
		const query = input.value.trim();
		if (query.length < minimum) return clear();
		timer = setTimeout(() => void search(query), PAUSE_MS);
	});
	form.addEventListener('submit', () => {
		clearTimeout(timer);
		request?.abort();
	});
}
