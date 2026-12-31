import { axe } from '@repo/test-utils/axe';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AvatarGroup } from '.';

const NAMES = ['김하늘', '이바다', '박구름', '최나무', '정노을', '한여름'];

const createItems = (names: string[]) => names.map((label, index) => ({ key: `${index}`, label }));
const createPeople = (count: number) =>
    createItems(Array.from({ length: count }, (_, index) => `사용자 ${index + 1}`));

const renderGroup = (props: Partial<AvatarGroup.Props> = {}) =>
    render(<AvatarGroup aria-label="참여자" items={createItems(NAMES)} {...props} />);

const getVisibleNames = () =>
    within(screen.getByRole('group', { name: '참여자' }))
        .getAllByRole('img')
        .map((element) => element.getAttribute('aria-label'));

const openHiddenNames = async () => {
    await userEvent.click(screen.getByRole('button'));
    return screen.findByRole('dialog', { name: '참여자' });
};

const getHiddenNames = (dialog: HTMLElement) =>
    within(dialog)
        .getAllByRole('listitem')
        .map((element) => element.textContent);

describe('AvatarGroup', () => {
    it('renders nothing for an empty list', () => {
        const { container } = renderGroup({ items: [] });

        expect(container).toBeEmptyDOMElement();
    });

    it('exposes each person as one image, never as a button', () => {
        renderGroup({ items: createItems(NAMES.slice(0, 4)) });

        expect(getVisibleNames()).toEqual(['김하늘', '이바다', '박구름', '최나무']);
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('takes only sm, md and lg, not the xl of Avatar', () => {
        expectTypeOf<AvatarGroup.Props['size']>().toEqualTypeOf<'sm' | 'md' | 'lg' | undefined>();
    });

    describe('max', () => {
        it('shows 4 people by default and counts a single extra person as "+1"', () => {
            renderGroup({ items: createItems(NAMES.slice(0, 5)) });

            expect(getVisibleNames()).toEqual(['김하늘', '이바다', '박구름', '최나무']);
            expect(screen.getByRole('button', { name: '+1명 더 보기' })).toHaveTextContent(/^\+1$/);
        });

        it.each([
            { max: 5, visible: 5 },
            { max: 6, visible: 5 },
            { max: Infinity, visible: 5 },
            { max: 0, visible: 1 },
            { max: -2, visible: 1 },
            { max: 0.5, visible: 1 },
            { max: 2.7, visible: 2 },
            { max: NaN, visible: 4 },
        ])('shows $visible of 6 people when max is $max', ({ max, visible }) => {
            renderGroup({ max });

            expect(getVisibleNames()).toEqual(NAMES.slice(0, visible));
            expect(screen.getByRole('button')).toHaveTextContent(`+${6 - visible}`);
        });
    });

    describe('"+N"', () => {
        it.each([
            { hidden: 99, text: '+99', name: '+99명 더 보기' },
            { hidden: 100, text: '99+', name: '99+, 100명 더 보기' },
            { hidden: 120, text: '99+', name: '99+, 120명 더 보기' },
        ])('shows "$text" and reads "$name" for $hidden people', ({ hidden, text, name }) => {
            renderGroup({ items: createPeople(4 + hidden) });

            expect(screen.getByRole('button', { name }).textContent).toBe(text);
        });

        it('passes the visible text and the real count to ariaLabels.overflow', () => {
            renderGroup({
                items: createPeople(124),
                ariaLabels: { overflow: (label, count) => `${label} more, ${count} in total` },
            });

            expect(
                screen.getByRole('button', { name: '99+ more, 120 in total' }),
            ).toBeInTheDocument();
        });
    });

    describe('hidden names', () => {
        it('lists everyone hidden when "+N" is clicked', async () => {
            renderGroup();
            expect(screen.queryByText('정노을')).not.toBeInTheDocument();

            const dialog = await openHiddenNames();

            expect(getHiddenNames(dialog)).toEqual(['정노을', '한여름']);
            expect(within(dialog).getByRole('list', { name: '참여자' })).toBeInTheDocument();
        });

        it('keeps two people with the same name apart', async () => {
            renderGroup({ items: createItems(['김하늘', '김하늘', '이바다', '이바다']), max: 2 });

            expect(getVisibleNames()).toEqual(['김하늘', '김하늘']);
            expect(getHiddenNames(await openHiddenNames())).toEqual(['이바다', '이바다']);
        });

        it.each(['{Enter}', ' '])(
            'opens with "%s", closes on Escape, returns focus',
            async (key) => {
                const user = userEvent.setup();
                renderGroup();
                const overflow = screen.getByRole('button');

                await user.tab();
                expect(overflow).toHaveFocus();

                await user.keyboard(key);
                expect(await screen.findByRole('dialog')).toBeInTheDocument();

                await user.keyboard('{Escape}');
                await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
                await waitFor(() => expect(overflow).toHaveFocus());
            },
        );
    });

    describe('popoverContent', () => {
        it('replaces the list of names', async () => {
            const { baseElement } = renderGroup({ popoverContent: <p>직접 그린 내용</p> });

            const dialog = await openHiddenNames();

            expect(within(dialog).getByText('직접 그린 내용')).toBeInTheDocument();
            expect(within(dialog).queryByRole('list')).not.toBeInTheDocument();
            expect(await axe(baseElement)).toHaveNoViolations();
        });

        it.each([null, undefined, false])('keeps the list of names for %s', async (content) => {
            renderGroup({ popoverContent: content });

            expect(getHiddenNames(await openHiddenNames())).toEqual(['정노을', '한여름']);
        });

        it('shows neither "+N" nor the content when nobody is hidden', () => {
            renderGroup({
                items: createItems(NAMES.slice(0, 4)),
                popoverContent: <p>직접 그린 내용</p>,
            });

            expect(screen.queryByRole('button')).not.toBeInTheDocument();
            expect(screen.queryByText('직접 그린 내용')).not.toBeInTheDocument();
        });
    });

    it('has no accessibility violations, closed or open', async () => {
        const { baseElement } = renderGroup();
        expect(await axe(baseElement)).toHaveNoViolations();

        await openHiddenNames();
        expect(await axe(baseElement)).toHaveNoViolations();
    });
});
