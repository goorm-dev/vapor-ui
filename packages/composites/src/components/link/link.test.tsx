/* eslint-disable jsx-a11y/anchor-has-content -- the render targets receive their children from Link */
import { createRef } from 'react';

import { axe } from '@repo/test-utils/axe';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Text } from '@vapor-ui/core';

import { Link } from '.';

const hasClassWithPrefix = (element: HTMLElement, prefix: string) =>
    Array.from(element.classList).some((name) => name.startsWith(prefix));

const getLink = () => screen.getByRole('link');

describe('Link', () => {
    describe('rendering', () => {
        it('renders an anchor with its href and children', () => {
            render(<Link href="/docs">문서 보기</Link>);

            const link = screen.getByRole('link', { name: '문서 보기' });

            expect(link.tagName).toBe('A');
            expect(link).toHaveAttribute('href', '/docs');
        });

        it('forwards the ref to the anchor element', () => {
            const ref = createRef<HTMLAnchorElement>();
            render(
                <Link ref={ref} href="/docs">
                    문서 보기
                </Link>,
            );

            expect(ref.current).toBeInstanceOf(HTMLAnchorElement);
            expect(ref.current).toBe(getLink());
        });

        it('passes id, title, tabIndex, aria-* and data-* through to the anchor', () => {
            render(
                <Link
                    href="/docs"
                    id="docs-link"
                    title="문서로 이동"
                    tabIndex={-1}
                    aria-current="page"
                    data-testid="docs"
                >
                    문서 보기
                </Link>,
            );

            const link = getLink();

            expect(link).toHaveAttribute('id', 'docs-link');
            expect(link).toHaveAttribute('title', '문서로 이동');
            expect(link).toHaveAttribute('tabindex', '-1');
            expect(link).toHaveAttribute('aria-current', 'page');
            expect(link).toHaveAttribute('data-testid', 'docs');
        });

        it('passes the native anchor attributes through', () => {
            render(
                <Link
                    href="/report.pdf"
                    download="report.pdf"
                    hrefLang="ko"
                    referrerPolicy="origin"
                >
                    보고서
                </Link>,
            );

            const link = getLink();

            expect(link).toHaveAttribute('download', 'report.pdf');
            expect(link).toHaveAttribute('hreflang', 'ko');
            expect(link).toHaveAttribute('referrerpolicy', 'origin');
        });

        it('calls onClick when clicked', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
            render(
                <Link href="/docs" onClick={onClick}>
                    문서 보기
                </Link>,
            );

            await user.click(getLink());

            expect(onClick).toHaveBeenCalledOnce();
        });
    });

    describe('styling', () => {
        it('colors the link by variant', () => {
            const { rerender } = render(<Link href="/docs">문서 보기</Link>);

            expect(getLink().style.cssText).toContain('--vapor-color-link-foreground-accent');

            rerender(
                <Link href="/docs" variant="default">
                    문서 보기
                </Link>,
            );

            expect(getLink().style.cssText).toContain('--vapor-color-link-foreground-default');
            expect(getLink().style.cssText).not.toContain('--vapor-color-link-foreground-accent');
        });

        it('applies the Text typography it is given and body1 by default', () => {
            const { container } = render(
                <>
                    <Text typography="body1">기준 body1</Text>
                    <Text typography="body3">기준 body3</Text>
                    <Link href="/default">기본</Link>
                    <Link href="/body3" typography="body3">
                        body3
                    </Link>
                </>,
            );
            const [body1, body3, byDefault, explicit] = Array.from(
                container.children,
            ) as HTMLElement[];

            expect(body1.className).not.toBe(body3.className);
            for (const name of body1.classList) expect(byDefault).toHaveClass(name);
            for (const name of body3.classList) expect(explicit).toHaveClass(name);
        });

        it('underlines only on hover, press and keyboard focus by default', () => {
            render(<Link href="/docs">문서 보기</Link>);

            const link = getLink();

            expect(link.style.cssText).toMatch(/--v-text-decoration-line-[\w]+: none/);
            expect(hasClassWithPrefix(link, 'v-text-decoration-line-hover-')).toBe(true);
            expect(hasClassWithPrefix(link, 'v-text-decoration-line-active-')).toBe(true);
            expect(hasClassWithPrefix(link, 'v-text-decoration-line-focus-visible-')).toBe(true);
        });

        it('underlines always with underline="always"', () => {
            render(
                <Link href="/docs" underline="always">
                    문서 보기
                </Link>,
            );

            const link = getLink();

            expect(link.style.cssText).toMatch(/--v-text-decoration-line-[\w]+: underline/);
            expect(hasClassWithPrefix(link, 'v-text-decoration-line-hover-')).toBe(false);
        });

        it('never underlines with underline="none"', () => {
            render(
                <Link href="/docs" underline="none">
                    문서 보기
                </Link>,
            );

            const link = getLink();

            expect(link.style.cssText).toMatch(/--v-text-decoration-line-[\w]+: none/);
            expect(link.style.cssText).not.toMatch(/--v-text-decoration-line-[\w]+: underline/);
            expect(hasClassWithPrefix(link, 'v-text-decoration-line-hover-')).toBe(false);
        });

        it('draws a focus ring only for keyboard focus', () => {
            render(<Link href="/docs">문서 보기</Link>);

            const link = getLink();

            expect(hasClassWithPrefix(link, 'v-outline-width-focus-visible-')).toBe(true);
            expect(
                Array.from(link.classList).some((name) =>
                    /^v-outline-width-(?!focus-visible)/.test(name),
                ),
            ).toBe(false);
            expect(link.style.cssText).toContain('--vapor-color-foreground-normal');
        });
    });

    describe('target="_blank"', () => {
        it('adds noopener and noreferrer', () => {
            render(
                <Link href="https://example.com" target="_blank">
                    외부 링크
                </Link>,
            );

            expect(getLink()).toHaveAttribute('rel', 'noopener noreferrer');
        });

        it('keeps the rel tokens it was given and appends the missing ones', () => {
            render(
                <Link href="https://example.com" target="_blank" rel="nofollow noopener">
                    외부 링크
                </Link>,
            );

            expect(getLink()).toHaveAttribute('rel', 'nofollow noopener noreferrer');
        });

        it('does not duplicate tokens that are already there', () => {
            render(
                <Link href="https://example.com" target="_blank" rel="noreferrer noopener">
                    외부 링크
                </Link>,
            );

            expect(getLink()).toHaveAttribute('rel', 'noreferrer noopener');
        });

        it('leaves rel untouched for other targets', () => {
            const { rerender } = render(
                <Link href="https://example.com" target="_self" rel="nofollow">
                    링크
                </Link>,
            );

            expect(getLink()).toHaveAttribute('rel', 'nofollow');

            rerender(
                <Link href="https://example.com" rel="nofollow">
                    링크
                </Link>,
            );

            expect(getLink()).toHaveAttribute('rel', 'nofollow');
        });

        it('adds no rel when there is no target', () => {
            render(<Link href="/docs">문서 보기</Link>);

            expect(getLink()).not.toHaveAttribute('rel');
        });
    });

    describe('render', () => {
        it('keeps the href of a router link element when Link has none', () => {
            render(
                <Link render={<a data-router href="/x" />} underline="none">
                    라우터 링크
                </Link>,
            );

            const link = getLink();

            expect(link).toHaveAttribute('href', '/x');
            expect(link).toHaveAttribute('data-router');
            expect(link.style.cssText).toContain('--vapor-color-link-foreground-accent');
        });

        it('does not add attributes it was not given to a router link element', () => {
            render(<Link render={<a href="/x" />}>라우터 링크</Link>);

            const link = getLink();

            expect(link).not.toHaveAttribute('target');
            expect(link).not.toHaveAttribute('rel');
            expect(link).not.toHaveAttribute('download');
        });

        it('lets the href of a router link element win over its own href', () => {
            render(
                <Link href="/outer" render={<a href="/inner" />}>
                    라우터 링크
                </Link>,
            );

            expect(getLink()).toHaveAttribute('href', '/inner');
        });

        it('keeps the href set by a render function that spreads props after it', () => {
            render(<Link render={(props) => <a href="/fn" {...props} />}>라우터 링크</Link>);

            expect(getLink()).toHaveAttribute('href', '/fn');
        });

        it('renders the element returned by a render function', () => {
            render(
                <Link href="/docs" render={(props) => <a {...props} data-custom="yes" />}>
                    문서 보기
                </Link>,
            );

            const link = getLink();

            expect(link).toHaveAttribute('href', '/docs');
            expect(link).toHaveAttribute('data-custom', 'yes');
            expect(link.style.cssText).toContain('--vapor-color-link-foreground-accent');
        });
    });

    describe('accessibility', () => {
        it('has no accessibility violations', async () => {
            const { container } = render(
                <p>
                    자세한 내용은 <Link href="/docs">문서</Link>와{' '}
                    <Link href="https://example.com" target="_blank">
                        외부 가이드
                    </Link>
                    를 확인하세요.
                </p>,
            );

            expect(await axe(container)).toHaveNoViolations();
        });
    });
});
