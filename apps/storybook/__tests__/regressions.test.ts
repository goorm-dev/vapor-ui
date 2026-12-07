// @ts-nocheck
import { expect, test } from '@playwright/test';

import manifest from '../storybook-static/index.json' with { type: 'json' };
import { isTestBedStory } from './test-bed-stories.mjs';

const targetComponent =
    process.env.COMPONENT ||
    process.argv.find((arg) => arg.startsWith('--component='))?.split('=')[1];

const storyIds = process.env.STORY_IDS?.split(',').filter(Boolean);

const filterStories = (stories) => {
    let filtered = stories.filter(isTestBedStory);

    if (storyIds?.length) {
        filtered = filtered.filter((story) => storyIds.includes(story.id));
    }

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
    try {
        const url = getStoryUrl(storybookUrl, id);

        await page.goto(url);
        await page.waitForSelector('#storybook-root > *');
        await page.waitForFunction(() => document.fonts.ready);
        await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
        await page.waitForLoadState('networkidle');
    } catch (error) {
        console.error(`Failed to navigate to story: ${id}`, error);
    }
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
