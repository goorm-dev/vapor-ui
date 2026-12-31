'use client';

import type { ReactNode } from 'react';

import { Avatar, Box, Button, Popover, Text, VStack } from '@vapor-ui/core';

type AvatarProps = Avatar.Root.Props;
type Size = NonNullable<AvatarGroupProps['size']>;

const DEFAULT_MAX = 4;
const MAX_LIMIT = 5;
const MAX_COUNT = 99;

const DIAMETER = {
    sm: 'var(--vapor-size-dimension-300)',
    md: 'var(--vapor-size-dimension-400)',
    lg: 'var(--vapor-size-dimension-500)',
} as const;

const OVERFLOW_TYPOGRAPHY = {
    sm: {
        fontSize: 'var(--vapor-typography-fontSize-025)',
        lineHeight: 'var(--vapor-typography-lineHeight-025)',
    },
    md: {
        fontSize: 'var(--vapor-typography-fontSize-050)',
        lineHeight: 'var(--vapor-typography-lineHeight-050)',
    },
    lg: {
        fontSize: 'var(--vapor-typography-fontSize-075)',
        lineHeight: 'var(--vapor-typography-lineHeight-075)',
    },
} as const;

// The space scale has no 10px step for lg, so every overlap comes from the diameter.
const getOverlap = (size: Size) => `calc(${DIAMETER[size]} / -4)`;

// A translucent border on the avatar itself would let the avatar underneath show through.
const INNER_BORDER = {
    content: { _after: '""' },
    position: { _after: 'absolute' },
    inset: { _after: '0' },
    border: {
        _after: '1px solid color-mix(in srgb, var(--vapor-color-black) 12%, transparent)',
    },
    // $css passes values through custom properties, where `inherit` never reaches border-radius.
    borderRadius: { default: '50%', _after: '50%' },
    pointerEvents: { _after: 'none' },
} as const;

const SCROLL_BOX = {
    // Without this cap, a long popup moves from below "+N" to its side.
    maxHeight: '15rem',
    overflowY: 'auto',
    outline: { _focusVisible: '2px solid var(--vapor-color-interaction-border-focus)' },
    outlineOffset: { _focusVisible: '2px' },
} as const;

const getVisibleLimit = (max: number) =>
    Number.isNaN(max) ? DEFAULT_MAX : Math.min(MAX_LIMIT, Math.max(1, Math.floor(max)));

const getOverflowName = (label: string, count: number) =>
    count > MAX_COUNT ? `${label}, ${count}명 더 보기` : `${label}명 더 보기`;

/* -----------------------------------------------------------------------------------------------*/

export const AvatarGroup = ({
    // functional
    items,
    'aria-label': ariaLabel,
    max = DEFAULT_MAX,
    ariaLabels,

    // variants
    size = 'md',

    // slots
    popoverContent,
}: AvatarGroup.Props) => {
    if (items.length === 0) return null;

    const limit = getVisibleLimit(max);
    const hiddenItems = items.slice(limit);

    return (
        <Box
            role="group"
            aria-label={ariaLabel}
            $css={{ display: 'inline-flex', verticalAlign: 'top' }}
        >
            {items.slice(0, limit).map(({ key, label, src }) => (
                <Avatar.Root
                    key={key}
                    role="img"
                    aria-label={label}
                    src={src}
                    alt={label}
                    size={size}
                    shape="circle"
                    $css={{
                        ...INNER_BORDER,
                        border: { default: 'none', ...INNER_BORDER.border },
                        marginInlineStart: { default: getOverlap(size), _firstChild: '$000' },
                    }}
                >
                    <Avatar.ImagePrimitive
                        aria-hidden
                        // Keeps the avatar underneath from showing through a transparent photo.
                        $css={{ backgroundColor: '$bg-canvas-base' }}
                    />
                    <Avatar.FallbackPrimitive aria-hidden />
                </Avatar.Root>
            ))}
            {hiddenItems.length > 0 && (
                <Overflow
                    items={hiddenItems}
                    groupLabel={ariaLabel}
                    getName={ariaLabels?.overflow ?? getOverflowName}
                    size={size}
                    popoverContent={popoverContent}
                />
            )}
        </Box>
    );
};

export interface AvatarGroupItem {
    /**
     * 항목을 구분하는 고유한 값을 지정한다. 이름이 같은 사람이 있어도 겹치지 않는 값을 사용한다.
     */
    key: string;

    /**
     * 사람의 이름을 지정한다. 스크린 리더가 이 이름을 읽고, 숨은 사람은 이름 목록에 글자로 표시한다.
     */
    label: string;

    /**
     * 프로필 사진의 주소를 지정한다. 사진이 없거나 불러오지 못하면 `label`의 첫 글자를 표시한다.
     */
    src?: AvatarProps['src'];
}

export interface AvatarGroupProps {
    /**
     * 표시할 사람을 순서대로 지정한다. 뒤에 오는 사람이 위에 쌓인다. 빈 배열이면 아무것도 표시하지 않는다.
     * @example
     * <AvatarGroup
     *     aria-label="프로젝트 참여자"
     *     items={[
     *         { key: '1', label: '김하늘', src: '...' },
     *         { key: '2', label: '이바다' },
     *     ]}
     * />
     */
    items: readonly AvatarGroupItem[];

    /**
     * 묶음의 이름을 지정한다. 스크린 리더가 어떤 사람들의 묶음인지 읽고, 숨은 사람의 이름 목록도 같은 이름을 사용한다.
     * @example
     * <AvatarGroup aria-label="프로젝트 참여자" items={items} />
     */
    'aria-label': string;

    /**
     * 표시할 아바타의 최대 개수를 1부터 5까지 지정한다. 넘는 사람은 숨기고 남은 수를 "+N"으로 표시한다. "+N"은 이 개수에 포함하지 않는다.
     * 5보다 크면 5로, 1보다 작으면 1로, 소수는 내림한 값으로, `NaN`은 기본값 4로 처리한다.
     * @default 4
     */
    max?: number;

    /**
     * 스크린 리더가 읽는 문구를 지정한다.
     */
    ariaLabels?: {
        /**
         * "+N" 버튼의 이름을 만든다. `label`은 화면에 보이는 글자("+3", "99+")이고 `count`는 실제로 숨은 인원이다.
         * 음성 명령으로 버튼을 누를 수 있도록 결과에 `label`을 포함한다.
         * 지정하지 않으면 "+3명 더 보기", 100명 이상은 "99+, 120명 더 보기"로 읽는다.
         * @example
         * <AvatarGroup ariaLabels={{ overflow: (label) => `${label} more` }} />
         */
        overflow?: (label: string, count: number) => string;
    };

    /**
     * 묶음에 속한 모든 아바타의 크기를 변경한다. 겹치는 폭과 "+N"의 크기도 함께 바뀐다.
     * @default "md"
     */
    size?: 'sm' | 'md' | 'lg';

    /**
     * "+N"을 누르면 열리는 팝업의 안쪽을 지정한다. 지정하지 않거나 `null`, `false`를 넘기면 숨은 사람의 이름 목록을 표시한다.
     * "+N"의 수와 맞도록 `items`와 같은 사람들을 보인다. 숨은 사람만이 아니라 전체를 보이려면 전체 데이터로 그린다. 숨은 사람이 없으면 "+N"이 없으므로 이 내용도 열 수 없다.
     * 여닫기, 위치, 팝업의 이름, 스크롤, 초점은 컴포넌트가 맡는다. 목록 같은 의미 구조, 글자 대비, 안쪽 버튼의 이름, 320px 화면에 맞는 폭은 쓰는 쪽이 맡는다.
     * 안쪽에서 닫으려면 `@vapor-ui/core`의 `Popover.Close`를 넣는다.
     * @example
     * <AvatarGroup
     *     aria-label="프로젝트 참여자"
     *     items={items}
     *     popoverContent={<MemberList members={members} />}
     * />
     */
    popoverContent?: ReactNode;
}

export namespace AvatarGroup {
    export type Props = AvatarGroupProps;
    export type Item = AvatarGroupItem;
}

/* -----------------------------------------------------------------------------------------------*/

interface OverflowProps {
    items: readonly AvatarGroupItem[];
    groupLabel: string;
    getName: (label: string, count: number) => string;
    size: Size;
    popoverContent: AvatarGroupProps['popoverContent'];
}

const Overflow = ({ items, groupLabel, getName, size, popoverContent }: OverflowProps) => {
    const count = items.length;
    // `condition && <Content />` must not open an empty popup.
    const hasContent = popoverContent != null && popoverContent !== false;
    const label = count > MAX_COUNT ? `${MAX_COUNT}+` : `+${count}`;

    return (
        <Popover.Root>
            <Popover.Trigger
                aria-label={getName(label, count)}
                render={
                    <Button
                        size={size}
                        colorPalette="secondary"
                        $css={{
                            ...INNER_BORDER,
                            flexShrink: 0,
                            width: DIAMETER[size],
                            padding: '$000',
                            marginInlineStart: getOverlap(size),
                            ...OVERFLOW_TYPOGRAPHY[size],
                            // The letterSpacing-000 token is a unitless calc(), which CSS drops here.
                            letterSpacing: '0',
                            fontWeight: 'var(--vapor-typography-fontWeight-500)',
                        }}
                    />
                }
            >
                {/* Browsers clip clicks to the round corners, so this square keeps sm at 24x24. */}
                <Box
                    render={<span />}
                    $css={{
                        position: 'absolute',
                        inset: '0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    {label}
                </Box>
            </Popover.Trigger>

            <Popover.Popup
                aria-label={groupLabel}
                // The inner box scrolls instead of the popup, which would clip its own arrow.
                $css={{
                    display: 'flex',
                    flexDirection: 'column',
                    // Popover's 12.5rem minimum would win over maxWidth when the root font size is large.
                    minWidth: 'min(12.5rem, var(--available-width))',
                    maxWidth: 'var(--available-width)',
                    maxHeight: 'var(--available-height)',
                    overflowWrap: 'anywhere',
                }}
                // Popover keeps its alignment by default, which cuts the list off at the screen edge.
                positionerElement={
                    <Popover.PositionerPrimitive collisionAvoidance={{ align: 'shift' }} />
                }
            >
                {/* WebKit doesn't focus scrollers, so without tabIndex keyboard users couldn't scroll. */}
                {hasContent ? (
                    <Box role="group" aria-label={groupLabel} tabIndex={0} $css={SCROLL_BOX}>
                        {popoverContent}
                    </Box>
                ) : (
                    <VStack
                        render={<ul />}
                        // Safari drops the list role when list-style is none.
                        role="list"
                        aria-label={groupLabel}
                        tabIndex={0}
                        $css={{
                            ...SCROLL_BOX,
                            gap: '$050',
                            margin: '$000',
                            padding: '$000',
                            listStyle: 'none',
                        }}
                    >
                        {items.map((item) => (
                            <Text key={item.key} render={<li />} typography="body2">
                                {item.label}
                            </Text>
                        ))}
                    </VStack>
                )}
            </Popover.Popup>
        </Popover.Root>
    );
};
