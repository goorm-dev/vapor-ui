import { axe } from '@repo/test-utils/axe';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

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

const getOverflow = (count: number) =>
    screen.getByRole('button', { name: `+${count}, 외 ${count}명` });
const queryOverflow = () => screen.queryByRole('button');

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

            expect(queryOverflow()).not.toBeInTheDocument();
        });

        it('hides the rest behind "+N"', () => {
            renderGroup({ max: 3 });

            expect(getNames()).toEqual(['김하늘', '이바다', '박구름']);
            expect(getOverflow(2)).toHaveTextContent('+2');
        });

        it.each([5, 6, Infinity, NaN])('shows everyone when max is %s for 5 people', (max) => {
            renderGroup({ max });

            expect(getNames()).toEqual(NAMES);
            expect(queryOverflow()).not.toBeInTheDocument();
        });

        it.each([
            { max: 0, expected: ['김하늘'], hidden: 4 },
            { max: -2, expected: ['김하늘'], hidden: 4 },
            { max: 2.7, expected: ['김하늘', '이바다'], hidden: 3 },
        ])('treats max $max as a whole number of at least 1', ({ max, expected, hidden }) => {
            renderGroup({ max });

            expect(getNames()).toEqual(expected);
            expect(getOverflow(hidden)).toBeInTheDocument();
        });

        it('has no accessibility violations', async () => {
            const { container } = renderGroup({ max: 3 });

            expect(await axe(container)).toHaveNoViolations();
        });
    });

    describe('hidden names', () => {
        const getListedNames = () =>
            within(screen.getByRole('dialog', { name: '외 2명' }))
                .getAllByRole('listitem')
                .map((element) => element.textContent);

        it('lists the hidden names when "+N" is clicked', async () => {
            const user = userEvent.setup();
            renderGroup({ max: 3 });

            expect(screen.queryByText('최나무')).not.toBeInTheDocument();

            await user.click(getOverflow(2));

            expect(getListedNames()).toEqual(['최나무', '정노을']);
        });

        it('opens with the keyboard, closes on Escape, and returns focus', async () => {
            const user = userEvent.setup();
            renderGroup({ max: 3 });

            await user.tab();
            expect(getOverflow(2)).toHaveFocus();

            await user.keyboard('{Enter}');
            expect(await screen.findByRole('dialog')).toBeInTheDocument();

            await user.keyboard('{Escape}');
            await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
            await waitFor(() => expect(getOverflow(2)).toHaveFocus());
        });

        it('lists names of items wrapped in another component', async () => {
            const user = userEvent.setup();
            const Member = ({ name }: { name: string }) => <AvatarGroup.Item alt={name} />;
            render(
                <AvatarGroup.Root aria-label="참여자" max={3}>
                    {NAMES.map((name) => (
                        <Member key={name} name={name} />
                    ))}
                </AvatarGroup.Root>,
            );

            await user.click(getOverflow(2));

            expect(getListedNames()).toEqual(['최나무', '정노을']);
        });

        it('has no accessibility violations while open', async () => {
            const user = userEvent.setup();
            const { baseElement } = renderGroup({ max: 3 });

            await user.click(getOverflow(2));

            expect(await axe(baseElement)).toHaveNoViolations();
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
