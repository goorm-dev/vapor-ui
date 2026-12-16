import { render } from 'vitest-browser-react';
import { page, server, userEvent } from 'vitest/browser';

import { Link } from '.';

type Underline = NonNullable<Link.Props['underline']>;

const UNDERLINES: [Underline, { rest: string; hover: string; focus: string }][] = [
    ['hover', { rest: 'none', hover: 'underline', focus: 'underline' }],
    ['always', { rest: 'underline', hover: 'underline', focus: 'underline' }],
    ['none', { rest: 'none', hover: 'none', focus: 'none' }],
];

// The real pointer stays where the previous test left it, which can be over the new link.
const renderLink = async (props: Partial<Link.Props> = {}) => {
    await render(
        <>
            <button type="button">Before</button>
            <Link href="#docs" onClick={(event) => event.preventDefault()} {...props}>
                Docs
            </Link>
        </>,
    );
    await userEvent.hover(page.getByRole('button', { name: 'Before' }));
};

const getLink = () => page.getByRole('link', { name: 'Docs' });

const styleOf = () => getComputedStyle(getLink().element());

// Safari skips links on Tab and needs Option+Tab, so Playwright WebKit on macOS does the same.
const tabsToLinks = !(server.browser === 'webkit' && server.platform === 'darwin');

const focusLinkWithKeyboard = async () => {
    await page.getByRole('button', { name: 'Before' }).click();
    if (tabsToLinks) await userEvent.tab();
    else await userEvent.keyboard('{Alt>}{Tab}{/Alt}');
    await expect.element(getLink()).toHaveFocus();
};

// Resolves the token through a probe element, because computed outline-color falls back to
// currentColor when the variable is undefined.
const resolveFocusToken = () => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--vapor-color-interaction-text-focus)';
    document.body.append(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return resolved;
};

describe('Link in a real browser', () => {
    it('defines the focus token and keeps it apart from the link color', async () => {
        await renderLink();

        const token = getComputedStyle(document.documentElement).getPropertyValue(
            '--vapor-color-interaction-text-focus',
        );

        expect(token.trim()).not.toBe('');
        expect(resolveFocusToken()).not.toBe(styleOf().color);
    });

    it('draws the focus ring for keyboard focus', async () => {
        await renderLink();

        await focusLinkWithKeyboard();

        await expect.poll(() => styleOf().outlineStyle).toBe('solid');
        expect(styleOf().outlineWidth).toBe('2px');
        expect(styleOf().outlineColor).toBe(resolveFocusToken());
    });

    it('draws no focus ring for pointer focus', async () => {
        await renderLink();

        await getLink().click();

        expect(styleOf().outlineStyle).toBe('none');
    });

    describe.each(UNDERLINES)('underline="%s"', (underline, expected) => {
        it('draws the line at rest', async () => {
            await renderLink({ underline });

            await expect.poll(() => styleOf().textDecorationLine).toBe(expected.rest);
        });

        it('draws the line on hover', async () => {
            await renderLink({ underline });
            // The hover rules sit behind '@media (hover: hover)'. Fail on a pointer-less browser instead of timing out.
            expect(matchMedia('(hover: hover)').matches).toBe(true);

            await userEvent.hover(getLink());

            await expect.poll(() => styleOf().textDecorationLine).toBe(expected.hover);
        });

        it('draws the line on keyboard focus', async () => {
            await renderLink({ underline });

            await focusLinkWithKeyboard();

            await expect.poll(() => styleOf().textDecorationLine).toBe(expected.focus);
        });
    });
});
