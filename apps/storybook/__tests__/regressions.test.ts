// @ts-nocheck
import { expect, test } from '@playwright/test';

import manifest from '../storybook-static/index.json' with { type: 'json' };
import { isTestBedStory } from './test-bed-stories.mjs';

const targetComponent =
    process.env.COMPONENT ||
    process.argv.find((arg) => arg.startsWith('--component='))?.split('=')[1];

const filterStories = (stories) => {
    let filtered = stories.filter(isTestBedStory);

    if (targetComponent) {
        filtered = filtered.filter((story) =>
            story.title.toLowerCase().includes(targetComponent.toLowerCase()),
        );
    }

    return filtered;
};

function getStoryUrl(storybookUrl: string, id: string): string {
    const params = new URLSearchParams({ id, viewMode: 'story' });

    return `${storybookUrl}/iframe.html?${params.toString()}`;
}

async function navigate(page, storybookUrl, id) {
    await page.goto(getStoryUrl(storybookUrl, id));
    await page.waitForSelector('body.sb-show-main');
    await page.waitForFunction(() => document.fonts.ready);
    await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
    await page.waitForLoadState('networkidle');
    // A story that throws still gets sb-show-main for a moment, then Storybook swaps it for sb-show-errordisplay.
    // Only the settled state tells a healthy story from the error page.
    await expect(page.locator('body.sb-show-main:not(.sb-show-errordisplay)')).toHaveCount(1);
}

const visualStories = filterStories(Object.values(manifest.entries));
const BASE_URL = 'http://localhost:9999';

visualStories.forEach((story) => {
    test(story.id, async ({ page }) => {
        await navigate(page, BASE_URL, story.id);

        // Playwright trims a string name past 60 characters in the actual file name; an array name keeps it whole.
        await expect(page).toHaveScreenshot([`${story.id}.png`], {
            fullPage: true,
            animations: 'disabled',
        });
    });
});
