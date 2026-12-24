import { defineConfig, devices } from '@playwright/test';

// The browser sees one address, like in production: proxy → site or mocked API (e2e/mock).
const port = 4329;
const sitePort = 4330;
const apiPort = 3929;

// Runs against the production build: the CSP is off in `astro dev`.
export default defineConfig({
	testDir: 'e2e',
	forbidOnly: !!process.env['CI'],
	use: { baseURL: `http://localhost:${port}` },
	projects: [
		{ name: 'desktop', use: devices['Desktop Chrome'], testIgnore: '**/performance.spec.ts' },
		// Only what depends on the width of the screen.
		{
			name: 'mobile',
			use: devices['Pixel 7'],
			grep: /@layout/,
			testIgnore: '**/performance.spec.ts',
		},
		{ name: 'performance', use: devices['Pixel 7'], testMatch: '**/performance.spec.ts' },
	],
	webServer: [
		{
			command: `node e2e/mock/server.ts ${apiPort}`,
			url: `http://localhost:${apiPort}/ready`,
			reuseExistingServer: false,
		},
		{
			command: 'pnpm build && pnpm start',
			env: {
				HOST: 'localhost',
				PORT: String(sitePort),
				API_URL: `http://localhost:${apiPort}`,
			},
			port: sitePort,
			timeout: 2 * 60_000,
			reuseExistingServer: false,
		},
		{
			// The same build with nothing at its API address, to test an outage.
			command: 'pnpm start',
			env: { HOST: 'localhost', PORT: '4331', API_URL: 'http://localhost:1' },
			port: 4331,
			reuseExistingServer: false,
		},
		{
			command: `node e2e/mock/proxy.ts ${port} ${sitePort} ${apiPort}`,
			port,
			reuseExistingServer: false,
		},
	],
});
