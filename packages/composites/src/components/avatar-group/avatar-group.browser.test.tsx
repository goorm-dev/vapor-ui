import '@vapor-ui/core/styles.css';

import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import { AvatarGroup } from '.';

const NAMES = ['김하늘', '이바다', '박구름', '최나무', '정노을'];

const renderGroup = (props: Partial<AvatarGroup.Root.Props> = {}, names = NAMES) =>
    render(
        <div style={{ padding: 40 }}>
            <AvatarGroup.Root aria-label="참여자" {...props}>
                {names.map((name) => (
                    <AvatarGroup.Item key={name} alt={name} />
                ))}
            </AvatarGroup.Root>
        </div>,
    );

const itemOf = (name: string) => page.getByRole('img', { name }).element() as HTMLElement;
const rectOf = (name: string) => itemOf(name).getBoundingClientRect();
const overflowOf = (count: number) =>
    page.getByRole('button', { name: `+${count}, 외 ${count}명` }).element() as HTMLElement;

describe('AvatarGroup layout', () => {
    it.each([
        { size: 'sm', width: 24, overlap: 6 },
        { size: 'md', width: 32, overlap: 6 },
        { size: 'lg', width: 40, overlap: 8 },
        { size: 'xl', width: 48, overlap: 12 },
    ] as const)('overlaps $size avatars by $overlap px', async ({ size, width, overlap }) => {
        await renderGroup({ size });

        expect(rectOf('김하늘').width).toBe(width);
        expect(rectOf('김하늘').left).toBe(
            page.getByRole('group').element().getBoundingClientRect().left,
        );
        expect(rectOf('김하늘').right - rectOf('이바다').left).toBe(overlap);
    });

    it('stacks the earlier person on top', async () => {
        await renderGroup();

        for (const [index, name] of NAMES.slice(1).entries()) {
            const { left, top, height } = rectOf(name);
            const topmost = document.elementFromPoint(left + 2, top + height / 2);

            expect(itemOf(NAMES[index]).contains(topmost)).toBe(true);
        }
    });

    it('separates avatars with a 2px ring in the background color', async () => {
        await renderGroup();

        for (const name of NAMES) {
            expect(getComputedStyle(itemOf(name)).boxShadow).toBe(
                'rgb(255, 255, 255) 0px 0px 0px 2px',
            );
        }
    });

    it.each(['sm', 'md', 'lg', 'xl'] as const)(
        'keeps "+12" inside the box and clear of the last avatar at %s',
        async (size) => {
            const names = Array.from({ length: 15 }, (_, index) => `사용자 ${index + 1}`);
            await renderGroup({ size, max: 3 }, names);

            const range = document.createRange();
            range.selectNodeContents(page.getByText('+12').element());
            const text = range.getBoundingClientRect();
            const separator = 2;

            expect(text.left).toBeGreaterThanOrEqual(rectOf('사용자 3').right + separator);
            expect(text.right).toBeLessThanOrEqual(overflowOf(12).getBoundingClientRect().right);
        },
    );

    it('applies the shape to every avatar', async () => {
        await renderGroup({ shape: 'square' });

        for (const name of NAMES) {
            expect(getComputedStyle(itemOf(name)).borderRadius).toBe('8px');
        }
    });

    it('raises "+N" above the last avatar while it has keyboard focus', async () => {
        await renderGroup({ max: 3 });
        const overflow = overflowOf(2);
        const { left, top, height } = overflow.getBoundingClientRect();
        const isOnTop = () =>
            overflow.contains(document.elementFromPoint(left + 2, top + height / 2));

        expect(isOnTop()).toBe(false);

        await userEvent.tab();

        expect(document.activeElement).toBe(overflow);
        expect(getComputedStyle(overflow).outlineStyle).toBe('solid');
        expect(isOnTop()).toBe(true);
    });

    it('keeps the name list on screen when the group sits at the left edge', async () => {
        await render(
            <div style={{ position: 'absolute', left: 0, top: 0 }}>
                <AvatarGroup.Root size="sm" max={1} aria-label="참여자">
                    {NAMES.map((name) => (
                        <AvatarGroup.Item key={name} alt={name} />
                    ))}
                </AvatarGroup.Root>
            </div>,
        );

        await userEvent.click(page.getByRole('button', { name: '+4, 외 4명' }));
        const dialog = page.getByRole('dialog');
        await expect.element(dialog).toBeVisible();

        await expect
            .poll(() => dialog.element().getBoundingClientRect().left)
            .toBeGreaterThanOrEqual(0);
    });
});
