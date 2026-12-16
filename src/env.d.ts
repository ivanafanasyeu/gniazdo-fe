declare namespace App {
	interface Locals {
		user: import('./lib/api/schema.d.ts').components['schemas']['User'] | null;
	}
}
