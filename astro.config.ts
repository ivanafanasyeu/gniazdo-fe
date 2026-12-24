import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import node from '@astrojs/node';
import { defineConfig, envField, fontProviders } from 'astro/config';

import { serveMapFile } from './scripts/serve-map-file.ts';

// Astro doesn't load .env for its own config, and the dev proxy needs API_URL.
if (existsSync('.env')) loadEnvFile('.env');

export default defineConfig({
	output: 'server',
	adapter: node({ mode: 'standalone', staticHeaders: true }),
	env: {
		schema: {
			API_URL: envField.string({
				context: 'server',
				access: 'secret',
				url: true,
				default: 'http://localhost:3000',
			}),
		},
	},
	security: {
		checkOrigin: true,
		csp: {
			directives: [
				"default-src 'self'",
				"img-src 'self' data:",
				"font-src 'self'",
				"connect-src 'self'",
				"object-src 'none'",
				"base-uri 'self'",
				"form-action 'self'",
			],
		},
	},
	fonts: [
		{
			provider: fontProviders.fontsource(),
			name: 'Inter',
			cssVariable: '--font-inter',
			// Only the weights in use: files with a range of weights are far larger (docs/testing.md).
			weights: ['400', '600'],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext', 'cyrillic'],
			fallbacks: ['system-ui', 'sans-serif'],
		},
		{
			provider: fontProviders.fontsource(),
			name: 'Source Serif 4',
			cssVariable: '--font-source-serif',
			weights: ['600'],
			styles: ['normal'],
			subsets: ['latin', 'latin-ext', 'cyrillic'],
			fallbacks: ['Georgia', 'serif'],
		},
	],
	vite: {
		plugins: [serveMapFile()],
		server: {
			proxy: { '/api': process.env['API_URL'] ?? 'http://localhost:3000' },
		},
	},
});
