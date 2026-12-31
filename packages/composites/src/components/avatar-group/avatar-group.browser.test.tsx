import '@vapor-ui/core/styles.css';

import type { ReactNode } from 'react';

import { Popover } from '@vapor-ui/core';
import { render } from 'vitest-browser-react';
import { page, server, userEvent } from 'vitest/browser';

import { AvatarGroup } from '.';

const PHOTO =
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>';

const SIZES = [
    { size: 'sm', diameter: 24, overlap: 6 },
    { size: 'md', diameter: 32, overlap: 8 },
    { size: 'lg', diameter: 40, overlap: 10 },
] as const;

const createPeople = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
        key: `${index}`,
        label: `사용자 ${index + 1}`,
    }));

const renderGroup = (props: Partial<AvatarGroup.Props> = {}) =>
    render(
        <div style={{ padding: 40 }}>
            <AvatarGroup aria-label="참여자" items={createPeople(6)} {...props} />
        </div>,
    );

const getAvatars = () =>
    page
        .getByRole('group')
        .getByRole('img')
        .elements()
        .map((element) => element as HTMLElement);
const getOverflow = () => page.getByRole('button').element() as HTMLElement;
const isHitAt = (element: HTMLElement, x: number, y: number) =>
    element.contains(document.elementFromPoint(x, y));

afterEach(async () => {
    await userEvent.unhover(document.body);
});

describe('AvatarGroup layout', () => {
    it.each(SIZES)(
        'overlaps $size circles by a quarter of $diameter px',
        async ({ size, diameter, overlap }) => {
            await renderGroup({ size });
            const rects = [...getAvatars(), getOverflow()].map((element) =>
                element.getBoundingClientRect(),
            );

            expect(rects).toHaveLength(5);
            expect(rects[0].left).toBe(40);
            for (const [index, rect] of rects.entries()) {
                expect([rect.width, rect.height]).toEqual([diameter, diameter]);
                if (index > 0) expect(rects[index - 1].right - rect.left).toBe(overlap);
            }
        },
    );

    it('stacks the later person on top and leaves "+N" uncovered', async () => {
        await renderGroup();

        for (const element of [...getAvatars().slice(1), getOverflow()]) {
            const { left, top, height } = element.getBoundingClientRect();

            expect(isHitAt(element, left + 2, top + height / 2)).toBe(true);
        }
    });

    it.each(SIZES)('takes clicks on the full square of "+N" at $size', async ({ size }) => {
        await renderGroup({ size });
        const overflow = getOverflow();
        const { left, right, top, bottom } = overflow.getBoundingClientRect();

        for (const x of [left + 0.5, right - 0.5]) {
            for (const y of [top + 0.5, bottom - 0.5]) {
                expect(isHitAt(overflow, x, y)).toBe(true);
            }
        }
    });

    it.each(
        SIZES.flatMap(({ size }) => [
            { size, hidden: 12, text: '+12' },
            { size, hidden: 100, text: '99+' },
        ]),
    )('keeps "$text" inside the border at $size', async ({ size, hidden, text }) => {
        await renderGroup({ size, items: createPeople(4 + hidden) });
        const range = document.createRange();
        range.selectNodeContents(page.getByText(text, { exact: true }).element());
        const textRect = range.getBoundingClientRect();
        const box = getOverflow().getBoundingClientRect();

        expect(textRect.left).toBeGreaterThanOrEqual(box.left + 1);
        expect(textRect.right).toBeLessThanOrEqual(box.right - 1);
    });

    it.each([
        { size: 'sm', fontSize: '10px', lineHeight: '14px' },
        { size: 'md', fontSize: '12px', lineHeight: '18px' },
        { size: 'lg', fontSize: '14px', lineHeight: '22px' },
    ] as const)(
        'sets "+N" in $fontSize/$lineHeight without letter spacing at $size',
        async ({ size, fontSize, lineHeight }) => {
            await render(
                <div style={{ letterSpacing: 5 }}>
                    <AvatarGroup aria-label="참여자" items={createPeople(6)} size={size} />
                </div>,
            );
            const style = getComputedStyle(page.getByText('+2', { exact: true }).element());

            expect([style.fontSize, style.lineHeight]).toEqual([fontSize, lineHeight]);
            expect(['normal', '0px']).toContain(style.letterSpacing);
        },
    );

    it('draws a round 1px border in 12% black over avatars and "+N"', async () => {
        await renderGroup();

        for (const element of [...getAvatars(), getOverflow()]) {
            const { borderTopWidth, borderTopColor, borderRadius } = getComputedStyle(
                element,
                '::after',
            );

            expect(getComputedStyle(element).borderTopWidth).toBe('0px');
            expect(borderTopWidth).toBe('1px');
            expect(borderRadius).toBe('50%');
            expect(borderTopColor).toMatch(
                /^(color\(srgb 0 0 0 \/ 0\.12\)|rgba\(0, 0, 0, 0\.12\))$/,
            );
        }
    });
});

describe('AvatarGroup interaction', () => {
    it('tints "+N" on hover without opening the list', async () => {
        await renderGroup();
        const getTint = () => getComputedStyle(getOverflow(), '::before').opacity;
        expect(getTint()).toBe('0');

        await userEvent.hover(getOverflow());

        await expect.poll(getTint).toBe('0.08');
        expect(page.getByRole('dialog').elements()).toHaveLength(0);
    });

    it('shows the focus outline above the last avatar', async () => {
        await renderGroup();
        const overflow = getOverflow();

        await userEvent.tab();

        expect(document.activeElement).toBe(overflow);
        const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(overflow);
        expect([outlineStyle, outlineWidth, outlineOffset]).toEqual(['solid', '2px', '2px']);
        // Hit testing ignores outlines, so this checks that the button itself is on top.
        const { left, top, height } = overflow.getBoundingClientRect();
        expect(isHitAt(overflow, left + 1, top + height / 2)).toBe(true);
    });

    it('keeps one image per person once the photo has loaded', async () => {
        await renderGroup({ items: [{ key: '1', label: '김하늘', src: PHOTO }] });
        await expect.poll(() => document.querySelector('img')?.naturalWidth).toBeGreaterThan(0);

        expect(getAvatars().map((element) => element.getAttribute('aria-label'))).toEqual([
            '김하늘',
        ]);
    });
});

describe('AvatarGroup name list at 320px', () => {
    it.each(['구름대학교 소프트웨어융합대학 컴퓨터공학과 홍길동 조교', 'a'.repeat(61)])(
        'wraps "%s" inside the screen',
        async (label) => {
            await page.viewport(320, 640);
            await render(
                <div style={{ position: 'absolute', left: 0, top: 0 }}>
                    <AvatarGroup
                        size="sm"
                        max={1}
                        aria-label="참여자"
                        items={[...createPeople(1), { key: 'long', label }]}
                    />
                </div>,
            );

            await userEvent.click(getOverflow());
            const list = page
                .getByRole('dialog')
                .getByRole('list', { name: '참여자', exact: true });
            await expect.element(list).toBeVisible();

            const popup = page.getByRole('dialog').element();
            await expect.poll(() => popup.getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
            expect(popup.getBoundingClientRect().right).toBeLessThanOrEqual(320);
            expect(list.element().scrollWidth).toBeLessThanOrEqual(list.element().clientWidth);
            expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
        },
    );
});

describe('AvatarGroup popup', () => {
    const MEMBERS = (
        <ul>
            {createPeople(24).map(({ key, label }) => (
                <li key={key} style={{ height: 48 }}>
                    {label}
                </li>
            ))}
        </ul>
    );

    const openPopup = async (popoverContent?: ReactNode, width = 320, height = 600) => {
        await page.viewport(width, height);
        await render(
            <div style={{ position: 'absolute', left: 0, top: 40 }}>
                <AvatarGroup
                    aria-label="참여자"
                    items={createPeople(28)}
                    popoverContent={popoverContent}
                />
            </div>,
        );
        const overflow = getOverflow();
        await userEvent.tab();
        await userEvent.keyboard('{Enter}');

        const popup = page.getByRole('dialog');
        const box = popup.getByRole(popoverContent ? 'group' : 'list', {
            name: '참여자',
            exact: true,
        });
        await expect.element(box).toHaveFocus();
        return { overflow, popup: popup.element(), box: box.element() };
    };

    it.each([
        { name: 'the names', content: undefined, width: 320, height: 600 },
        { name: 'custom content', content: MEMBERS, width: 320, height: 600 },
        { name: 'the names', content: undefined, width: 320, height: 240 },
        { name: 'custom content', content: MEMBERS, width: 320, height: 240 },
        // Only a wide screen has room for the popup to move to the side of "+N".
        { name: 'custom content', content: MEMBERS, width: 800, height: 600 },
    ])(
        'opens $name of 24 people below "+N" on a $width by $height screen',
        async ({ content, width, height }) => {
            const { overflow, popup, box } = await openPopup(content, width, height);

            await expect
                .poll(() => popup.getBoundingClientRect().top)
                .toBeGreaterThanOrEqual(overflow.getBoundingClientRect().bottom);
            await expect
                .poll(() => popup.getBoundingClientRect().bottom)
                .toBeLessThanOrEqual(height);
            const { left, right } = popup.getBoundingClientRect();
            expect(left).toBeGreaterThanOrEqual(0);
            expect(right).toBeLessThanOrEqual(width);
            expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
            if (height === 600) expect(box.clientHeight).toBe(240);
        },
    );

    it('stays inside a 320px screen when the root font size is doubled', async () => {
        document.documentElement.style.fontSize = '32px';
        onTestFinished(() => {
            document.documentElement.style.removeProperty('font-size');
        });
        const { popup } = await openPopup();

        await expect.poll(() => popup.getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
        await expect.poll(() => popup.getBoundingClientRect().right).toBeLessThanOrEqual(320);
    });

    it.each([
        { name: 'the names', content: undefined, role: 'list' },
        { name: 'custom content', content: <p>안내</p>, role: 'group' },
    ])('opens from a click on the corner and focuses $name', async ({ content, role }) => {
        await renderGroup({ size: 'sm', popoverContent: content });

        await userEvent.click(getOverflow(), { position: { x: 1, y: 1 } });

        const box = page.getByRole('dialog').getByRole(role, { name: '참여자', exact: true });
        await expect.element(box).toHaveFocus();
    });

    it('scrolls with the keyboard when nothing inside takes focus', async () => {
        const { box } = await openPopup(MEMBERS);

        // WebKit drops a key pressed right after the popup opens, so the press is retried.
        await expect
            .poll(async () => {
                await userEvent.keyboard('{ArrowDown}');
                return box.scrollTop;
            })
            .toBeGreaterThan(0);

        await userEvent.keyboard('{End}');
        await expect
            .poll(() => box.scrollHeight - box.clientHeight - box.scrollTop)
            .toBeLessThanOrEqual(1);
    });

    it('moves focus from the box to a link and a button, then back to "+N" on Escape', async () => {
        await openPopup(
            <>
                <a href="#profile">프로필</a>
                <button type="button">초대</button>
            </>,
        );
        const overflow = page.getByRole('button', { name: '+24명 더 보기' });

        // Safari skips links on Tab by default and reaches them with Option+Tab.
        await userEvent.keyboard(server.browser === 'webkit' ? '{Alt>}{Tab}{/Alt}' : '{Tab}');
        await expect.element(page.getByRole('link', { name: '프로필' })).toHaveFocus();
        await userEvent.tab();
        await expect.element(page.getByRole('button', { name: '초대' })).toHaveFocus();

        await userEvent.keyboard('{Escape}');
        await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
        await expect.element(overflow).toHaveFocus();
    });

    it('returns focus to "+N" when Popover.Close inside is pressed', async () => {
        const { overflow } = await openPopup(<Popover.Close>닫기</Popover.Close>);

        await userEvent.click(page.getByRole('button', { name: '닫기' }));

        await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
        await expect.element(overflow).toHaveFocus();
    });

    it('returns focus to "+N" on Escape when nothing inside takes focus', async () => {
        await openPopup(<p>안내</p>);

        await userEvent.keyboard('{Escape}');

        await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
        await expect.element(page.getByRole('button')).toHaveFocus();
    });
});
