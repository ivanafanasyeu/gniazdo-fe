import { describe, expect, it } from 'vitest';

import { describeBrowser } from './user-agent.ts';

const webkit = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('describeBrowser', () => {
	it.each([
		['Firefox, macOS', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Firefox/146.0'],
		[
			'Chrome, Android',
			`Mozilla/5.0 (Linux; Android 10; K) ${webkit} Chrome/143.0 Mobile Safari/537.36`,
		],
		[
			'Edge, Windows',
			`Mozilla/5.0 (Windows NT 10.0) ${webkit} Chrome/143.0 Safari/537.36 Edg/143.0`,
		],
		[
			'Opera, Linux',
			`Mozilla/5.0 (X11; Linux x86_64) ${webkit} Chrome/143.0 Safari/537.36 OPR/120.0`,
		],
		[
			'Samsung Internet, Android',
			`Mozilla/5.0 (Linux; Android 10; K) ${webkit} SamsungBrowser/29.0 Chrome/136.0 Safari/537.36`,
		],
		[
			'Safari, iPhone',
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1',
		],
		[
			'Chrome, iPhone',
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) CriOS/143.0 Mobile/15E148 Safari/604.1',
		],
		['Windows', 'Something (Windows NT 10.0)'],
	])('recognises %s', (name, userAgent) => {
		expect(describeBrowser(userAgent)).toBe(name);
	});

	it.each([undefined, '', 'curl/8.7.1'])('gives up on %s', (userAgent) => {
		expect(describeBrowser(userAgent)).toBeUndefined();
	});
});
