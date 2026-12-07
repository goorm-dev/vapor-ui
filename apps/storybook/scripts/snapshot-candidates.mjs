import { execFileSync } from 'node:child_process';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { isTestBedStory } from '../__tests__/test-bed-stories.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCREENSHOTS = join(ROOT, '__tests__/screenshots');
const RESULTS = join(ROOT, '__tests__/results');
const DARWIN = { project: 'webkit', platform: 'darwin' };

const suffixOf = ({ project, platform }) => `-${project}-${platform}.png`;
const snapshotFile = (storyId, target) => storyId + suffixOf(target);
const storyIdOf = (file, target) => file.slice(0, -suffixOf(target).length);

const isTracked = (file) => {
    try {
        execFileSync('git', ['ls-files', '--error-unmatch', join(SCREENSHOTS, file)], {
            cwd: ROOT,
            stdio: 'ignore',
        });
        return true;
    } catch {
        return false;
    }
};

const readManifests = (dir, headSha) =>
    readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => {
            const path = join(dir, entry.name);
            const manifest = JSON.parse(readFileSync(join(path, 'manifest.json'), 'utf8'));
            if (manifest.headSha !== headSha) {
                throw new Error(
                    `${entry.name} was taken at ${manifest.headSha}, but the branch is at ${headSha}. Wait for Visual Regression on the latest commit.`,
                );
            }
            return { ...manifest, path };
        });

function collect({ project, platform, 'head-sha': headSha, 'base-sha': baseSha = '', out }) {
    const target = { project, platform };
    const updated = [];
    const added = [];
    mkdirSync(out, { recursive: true });

    const actuals = existsSync(RESULTS)
        ? readdirSync(RESULTS, { recursive: true }).filter((file) => file.endsWith('-actual.png'))
        : [];
    for (const actual of actuals) {
        const file = snapshotFile(basename(actual, '-actual.png'), target);
        copyFileSync(join(RESULTS, actual), join(out, file));
        (isTracked(file) ? updated : added).push(file);
    }

    const index = JSON.parse(readFileSync(join(ROOT, 'storybook-static/index.json'), 'utf8'));
    const live = new Set(
        Object.values(index.entries)
            .filter(isTestBedStory)
            .map((story) => snapshotFile(story.id, target)),
    );
    const baselines = existsSync(SCREENSHOTS) ? readdirSync(SCREENSHOTS) : [];
    const removed = baselines.filter((file) => file.endsWith(suffixOf(target)) && !live.has(file));

    if (!updated.length && !added.length && !removed.length) {
        rmSync(out, { recursive: true, force: true });
        return;
    }
    writeFileSync(
        join(out, 'manifest.json'),
        JSON.stringify({ headSha, baseSha, project, platform, updated, added, removed }, null, 4),
    );
    if (removed.length) {
        console.log(
            `::error::Snapshots without a story: ${removed.join(', ')}. Run Update Visual Snapshots to delete them.`,
        );
        process.exitCode = 1;
    }
}

function plan({ dir, 'head-sha': headSha }) {
    const manifests = readManifests(dir, headSha);
    const baseShas = new Set(manifests.map((manifest) => manifest.baseSha));
    if (baseShas.size > 1) {
        throw new Error(
            `Manifests were taken on different base commits: ${[...baseShas].join(', ')}.`,
        );
    }
    const storyIds = new Set(
        manifests.flatMap((manifest) =>
            [...manifest.updated, ...manifest.added].map((file) => storyIdOf(file, manifest)),
        ),
    );
    console.log(`base-sha=${[...baseShas][0] ?? ''}`);
    console.log(`story-ids=${[...storyIds].sort().join(',')}`);
}

function apply({ dir, 'head-sha': headSha }) {
    mkdirSync(SCREENSHOTS, { recursive: true });
    for (const manifest of readManifests(dir, headSha)) {
        for (const file of [...manifest.updated, ...manifest.added]) {
            copyFileSync(join(manifest.path, file), join(SCREENSHOTS, file));
        }
        for (const file of manifest.removed) {
            rmSync(join(SCREENSHOTS, file), { force: true });
            rmSync(join(SCREENSHOTS, snapshotFile(storyIdOf(file, manifest), DARWIN)), {
                force: true,
            });
        }
    }
}

const commands = { collect, plan, apply };
const [command, ...rest] = process.argv.slice(2);
const { values } = parseArgs({
    args: rest,
    options: {
        project: { type: 'string' },
        platform: { type: 'string' },
        'head-sha': { type: 'string' },
        out: { type: 'string' },
        dir: { type: 'string' },
        'base-sha': { type: 'string' },
    },
});

if (!commands[command] || !values['head-sha']) {
    console.error('usage: snapshot-candidates.mjs <collect|plan|apply> --head-sha <sha> [options]');
    process.exit(2);
}
commands[command](values);
