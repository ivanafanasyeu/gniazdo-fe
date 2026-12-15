import { defineConfig, devices } from '@playwright/test';

const port = 4329;

// Runs against the production build: the CSP is off in `astro dev`.
export default defineConfig({
	testDir: 'e2e',
	forbidOnly: !!process.env['CI'],
	use: { baseURL: `http://localhost:${port}` },
	projects: [
		{ name: 'desktop', use: devices['Desktop Chrome'] },
		{ name: 'mobile', use: devices['Pixel 7'] },
	],
	webServer: {
		command: 'pnpm build && pnpm start',
		env: { HOST: 'localhost', PORT: String(port) },
		port,
		reuseExistingServer: false,
	},
});
