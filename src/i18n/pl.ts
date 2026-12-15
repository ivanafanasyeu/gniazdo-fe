// Defines the keys every other language must have.
export const pl = {
	'site.tagline': 'opinie o budynkach',
	'site.skipToContent': 'Przejdź do treści',
	'site.language': 'Język',
	'home.title': 'Oceń budynek, nie mieszkanie.',
	'home.intro':
		'Opinie mieszkańców, które pomogą Ci poznać budynek, zanim kupisz lub wynajmiesz mieszkanie.',
	'notFound.title': 'Nie ma takiej strony',
	'notFound.home': 'Wróć na stronę główną',
} as const;

export type MessageKey = keyof typeof pl;
export type Messages = Readonly<Record<MessageKey, string>>;
