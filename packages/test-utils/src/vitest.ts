import { playwright } from '@vitest/browser-playwright';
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
        },
    },
    {
        extends: true,
        // Pre-bundling vitest-axe emits a chunk that imports tinyrainbow, which pnpm does not expose to the consumer package.
        optimizeDeps: { exclude: ['vitest-axe'] },
        test: {
            name: 'browser',
            include: [BROWSER_SUFFIX],
            exclude: ['node_modules', 'dist'],
            browser: {
                enabled: true,
                headless: true,
                provider: playwright({ contextOptions: { timezoneId: 'UTC', locale: 'en-US' } }),
                instances: parseBrowsers().map((browser) => ({ browser })),
            },
        },
    },
];
