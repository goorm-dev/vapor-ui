import { axe, installAxeMatchers } from './axe.ts';

installAxeMatchers();

const mount = (html: string) => {
    const root = document.createElement('div');
    root.innerHTML = html;
    document.body.append(root);

    return root;
};

afterEach(() => {
    document.body.replaceChildren();
});

describe('axe', () => {
    it('passes a plain accessible element', async () => {
        const root = mount('<button type="button">Save</button>');

        expect(await axe(root)).toHaveNoViolations();
    });

    it('reports a violation', async () => {
        const root = mount('<button type="button"></button>');

        const { violations } = await axe(root);

        expect(violations.map(({ id }) => id)).toContain('button-name');
    });

    it('does not ask for page landmarks', async () => {
        const root = mount('<p>Content outside any landmark</p>');

        expect(await axe(root)).toHaveNoViolations();
    });

    it('ignores a Base UI focus guard', async () => {
        const root = mount(
            '<span data-base-ui-focus-guard="" tabindex="0" aria-hidden="true"></span>',
        );

        expect(await axe(root)).toHaveNoViolations();
    });

    it('still reports a tabbable aria-hidden element that is not a focus guard', async () => {
        const root = mount('<span tabindex="0" aria-hidden="true"></span>');

        const { violations } = await axe(root);

        expect(violations.map(({ id }) => id)).toContain('aria-hidden-focus');
    });
});
