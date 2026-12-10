import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
import type { TestProjectConfiguration } from 'vitest/config';

type BrowserName = 'chromium' | 'firefox' | 'webkit';

const BROWSER_SUFFIX = 'src/**/*.browser.test.{ts,tsx}';

const parseBrowsers = (value = process.env.VITEST_BROWSERS): BrowserName[] => {
    const names = (value ?? '')
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean);

    return (names.length > 0 ? names : ['chromium']) as BrowserName[];
};

/**
 * Two Vitest projects split by file suffix: `unit` runs `*.test.{ts,tsx}` in happy-dom and
 * `browser` runs `*.browser.test.{ts,tsx}` in real browsers. Pass the result to `test.projects`.
 * `VITEST_BROWSERS` (comma list of chromium, firefox, webkit) picks the browsers and defaults to chromium.
 */
export const createVitestProjects = (): TestProjectConfiguration[] => [
    {
        extends: true,
        test: {
            name: 'unit',
            environment: 'happy-dom',
            include: ['src/**/*.test.{ts,tsx}'],
            exclude: ['node_modules', 'dist', BROWSER_SUFFIX],
            setupFiles: ['./vitest.setup.ts'],
        },
    },
    {
        extends: true,
        test: {
            name: 'browser',
            include: [BROWSER_SUFFIX],
            exclude: ['node_modules', 'dist'],
            // The package setup loads vitest-axe, which needs Node. axe runs in the unit project only.
            setupFiles: [fileURLToPath(new URL('./browser-setup.js', import.meta.url))],
            browser: {
                enabled: true,
                headless: true,
                provider: playwright({ contextOptions: { timezoneId: 'UTC', locale: 'en-US' } }),
                instances: parseBrowsers().map((browser) => ({ browser })),
            },
        },
    },
];
