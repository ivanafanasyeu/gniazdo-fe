type Rule = readonly [pattern: RegExp, name: string];

// Order matters: most browsers also claim to be Chrome and Safari, and Android to be Linux.
const browsers: readonly Rule[] = [
	[/Edg(e|A|iOS)?\//, 'Edge'],
	[/OPR\//, 'Opera'],
	[/SamsungBrowser\//, 'Samsung Internet'],
	[/(Firefox|FxiOS)\//, 'Firefox'],
	[/(Chrome|CriOS)\//, 'Chrome'],
	[/Version\/.*Safari\//, 'Safari'],
];
const systems: readonly Rule[] = [
	[/iPhone/, 'iPhone'],
	[/iPad/, 'iPad'],
	[/Android/, 'Android'],
	[/Windows/, 'Windows'],
	[/Mac OS X/, 'macOS'],
	[/CrOS/, 'ChromeOS'],
	[/Linux/, 'Linux'],
];

export function describeBrowser(userAgent = ''): string | undefined {
	const names = [browsers, systems].flatMap(
		(rules) => rules.find(([pattern]) => pattern.test(userAgent))?.[1] ?? [],
	);
	return names.length > 0 ? names.join(', ') : undefined;
}
