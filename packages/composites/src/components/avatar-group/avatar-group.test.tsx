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
