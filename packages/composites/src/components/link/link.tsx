import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

import { Text } from '@vapor-ui/core';

type TextProps = Text.Props;
type AnchorProps = ComponentPropsWithoutRef<'a'>;
type LinkStyles = NonNullable<TextProps['$css']>;

export interface LinkProps {
    /**
     * 링크의 색상을 정한다. `accent`는 강조 링크, `default`는 본문 곁의 보조 링크에 사용한다.
     * @default "accent"
     */
    variant?: 'accent' | 'default';

    /**
     * 링크 텍스트의 타이포그래피를 정한다. 주변 본문과 같은 스타일을 지정하면 문장 속에 자연스럽게 섞인다.
     * @default "body1"
     */
    typography?: TextProps['typography'];

    /**
     * 밑줄을 표시하는 시점을 정한다. `hover`는 호버·눌림·키보드 포커스일 때만, `always`는 항상, `none`은 표시하지 않는다.
     * @default "hover"
     */
    underline?: 'hover' | 'always' | 'none';

    /**
     * 이동할 URL을 지정한다. `render`로 라우터 링크를 넘겼을 때 생략하면 그 요소의 `href`를 그대로 사용한다.
     * `render`를 쓸 때는 `href`를 render 요소에만 지정한다. 둘 다 지정하면 render 요소의 값이 우선한다.
     * @example
     * <Link href="/docs">문서 보기</Link>
     */
    href?: AnchorProps['href'];

    /**
     * 링크를 열 위치를 지정한다. `_blank`이면 `rel`에 `noopener`와 `noreferrer`를 자동으로 추가한다.
     * `render`를 쓸 때도 `target`과 `rel`은 render 요소가 아니라 Link에 지정한다. render 요소에 지정하면 `rel`을 보강하지 않는다.
     * @example
     * <Link href="https://vapor-ui.goorm.io" target="_blank">새 탭에서 열기</Link>
     */
    target?: AnchorProps['target'];

    /**
     * 현재 문서와 링크 대상의 관계를 지정한다. `target="_blank"`이면 이미 적은 값(예: `nofollow`)은 유지하고 빠진 `noopener`·`noreferrer`만 덧붙인다.
     */
    rel?: AnchorProps['rel'];

    /**
     * 링크를 이동하지 않고 파일로 내려받는다. 문자열을 주면 저장할 파일명으로 사용한다.
     */
    download?: AnchorProps['download'];

    /**
     * 링크 대상 문서의 언어를 지정한다.
     * @example
     * <Link href="https://example.com/en" hrefLang="en">English</Link>
     */
    hrefLang?: AnchorProps['hrefLang'];

    /**
     * 링크를 따라갈 때 요청에 담을 리퍼러 정보의 범위를 지정한다.
     */
    referrerPolicy?: AnchorProps['referrerPolicy'];

    /**
     * 링크를 클릭했을 때 호출한다.
     * @example
     * <Link href="/docs" onClick={() => track('docs')}>문서 보기</Link>
     */
    onClick?: AnchorProps['onClick'];

    /**
     * 기본 `<a>` 대신 렌더링할 링크 요소를 지정한다. Next.js `Link`나 React Router `Link`처럼 링크 요소만 넘긴다.
     * `<button>` 등 링크가 아닌 요소는 넘기지 않는다.
     * @example
     * <Link render={<NextLink href="/docs" />}>문서 보기</Link>
     */
    render?: TextProps['render'];

    /**
     * 요소의 `id`를 지정한다.
     */
    id?: AnchorProps['id'];

    /**
     * 키보드 탭 순서를 지정한다.
     */
    tabIndex?: AnchorProps['tabIndex'];

    /**
     * 마우스를 올렸을 때 표시할 보조 설명을 지정한다.
     */
    title?: AnchorProps['title'];

    /**
     * 링크에 표시할 내용이다.
     */
    children: ReactNode;
}

type LinkVariant = NonNullable<LinkProps['variant']>;
type LinkUnderline = NonNullable<LinkProps['underline']>;

const BASE_CSS = {
    display: 'inline',
    textUnderlineOffset: '0.15em',
    outlineWidth: { _focusVisible: '2px' },
    outlineStyle: { _focusVisible: 'solid' },
    outlineColor: { _focusVisible: '$fg-normal' },
    outlineOffset: { _focusVisible: '2px' },
    borderRadius: { _focusVisible: '$050' },
} satisfies LinkStyles;

const VARIANT_CSS: Record<LinkVariant, LinkStyles> = {
    accent: { color: '$fg-link-accent' },
    default: { color: '$fg-link-default' },
};

const UNDERLINE_CSS: Record<LinkUnderline, LinkStyles> = {
    always: { textDecorationLine: 'underline' },
    hover: {
        textDecorationLine: {
            default: 'none',
            _hover: 'underline',
            _active: 'underline',
            _focusVisible: 'underline',
        },
    },
    none: { textDecorationLine: 'none' },
};

// href는 Text가 anchorProps에서 병합하므로 여기서는 비어 있다.
// eslint-disable-next-line jsx-a11y/anchor-is-valid
const defaultRender = <a />;

const REQUIRED_BLANK_REL = ['noopener', 'noreferrer'];

const hardenRel = (target: LinkProps['target'], rel: LinkProps['rel']) => {
    if (target !== '_blank') return rel;

    const tokens = rel?.split(/\s+/).filter(Boolean) ?? [];
    const present = tokens.map((token) => token.toLowerCase());
    const missing = REQUIRED_BLANK_REL.filter((token) => !present.includes(token));

    return [...tokens, ...missing].join(' ');
};

// `render`로 받은 라우터 링크 요소의 자체 속성(href 등)을 undefined로 덮어쓰지 않도록 명시된 값만 남긴다.
const omitUndefined = <T extends object>(props: T) =>
    Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)) as T;

/**
 * 페이지 이동을 위한 텍스트 링크. 기본으로 `<a>` 요소를 렌더링한다.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(
    (
        {
            variant = 'accent',
            typography = 'body1',
            underline = 'hover',
            href,
            target,
            rel,
            download,
            hrefLang,
            referrerPolicy,
            onClick,
            render = defaultRender,
            children,
            ...props
        },
        ref,
    ) => {
        const anchorProps = omitUndefined({
            href,
            target,
            rel: hardenRel(target, rel),
            download,
            hrefLang,
            referrerPolicy,
            onClick,
        });

        return (
            <Text
                ref={ref}
                render={render}
                typography={typography}
                $css={{ ...BASE_CSS, ...VARIANT_CSS[variant], ...UNDERLINE_CSS[underline] }}
                {...anchorProps}
                {...props}
            >
                {children}
            </Text>
        );
    },
);
Link.displayName = 'Link';

export namespace Link {
    export type Props = LinkProps;
}
