import '@vapor-ui/core/styles.css';

import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';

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
            expect(text.right).toBeLessThanOrEqual(rectOf('+12, 외 12명').right);
        },
    );

    it('applies the shape to every avatar', async () => {
        await renderGroup({ shape: 'square' });

        for (const name of NAMES) {
            expect(getComputedStyle(itemOf(name)).borderRadius).toBe('8px');
        }
    });
});
