import { axe } from '@repo/test-utils/axe';
import { render, screen, within } from '@testing-library/react';

import { AvatarGroup } from '.';

const NAMES = ['김하늘', '이바다', '박구름', '최나무', '정노을'];

const renderGroup = (props: Partial<AvatarGroup.Root.Props> = {}, names = NAMES) =>
    render(
        <AvatarGroup.Root aria-label="참여자" {...props}>
            {names.map((name) => (
                <AvatarGroup.Item key={name} alt={name} />
            ))}
        </AvatarGroup.Root>,
    );

const getNames = () =>
    within(screen.getByRole('group', { name: '참여자' }))
        .getAllByRole('img')
        .map((element) => element.getAttribute('aria-label'));

describe('AvatarGroup', () => {
    it('exposes every full name in reading order', () => {
        renderGroup();

        expect(getNames()).toEqual(NAMES);
    });

    it('exposes the same name when a photo is given', () => {
        render(
            <AvatarGroup.Root aria-label="참여자">
                <AvatarGroup.Item src="data:image/svg+xml,<svg/>" alt="김하늘" />
            </AvatarGroup.Root>,
        );

        expect(getNames()).toEqual(['김하늘']);
    });

    it('ignores empty children', () => {
        render(
            <AvatarGroup.Root aria-label="참여자">
                {null}
                <AvatarGroup.Item alt="김하늘" />
                {false}
            </AvatarGroup.Root>,
        );

        expect(getNames()).toEqual(['김하늘']);
    });

    describe('max', () => {
        it('shows everyone when max is not set', () => {
            renderGroup();

            expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
        });

        it('hides the rest behind "+N"', () => {
            renderGroup({ max: 3 });

            expect(getNames()).toEqual(['김하늘', '이바다', '박구름', '+2, 외 2명']);
            expect(screen.getByText('+2')).toBeInTheDocument();
        });

        it.each([5, 6, Infinity, NaN])('shows everyone when max is %s for 5 people', (max) => {
            renderGroup({ max });

            expect(getNames()).toEqual(NAMES);
        });

        it.each([
            { max: 0, expected: ['김하늘', '+4, 외 4명'] },
            { max: -2, expected: ['김하늘', '+4, 외 4명'] },
            { max: 2.7, expected: ['김하늘', '이바다', '+3, 외 3명'] },
        ])('treats max $max as a whole number of at least 1', ({ max, expected }) => {
            renderGroup({ max });

            expect(getNames()).toEqual(expected);
        });

        it('has no accessibility violations', async () => {
            const { container } = renderGroup({ max: 3 });

            expect(await axe(container)).toHaveNoViolations();
        });
    });

    it('throws when an item is rendered outside the group', () => {
        expect(() => render(<AvatarGroup.Item alt="김하늘" />)).toThrow(
            'AvatarGroupItemContext is missing',
        );
    });

    it('has no accessibility violations', async () => {
        const { container } = renderGroup();

        expect(await axe(container)).toHaveNoViolations();
    });
});
