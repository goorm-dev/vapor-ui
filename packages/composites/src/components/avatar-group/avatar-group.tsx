'use client';

import type { ReactNode } from 'react';
import { Children, createContext, isValidElement, useContext } from 'react';

import { Avatar, Box } from '@vapor-ui/core';

type AvatarProps = Avatar.Root.Props;
type Size = NonNullable<AvatarProps['size']>;
type Shape = NonNullable<AvatarProps['shape']>;

interface AvatarGroupItemContextValue {
    size: Size;
    shape: Shape;
    zIndex: number;
}

const AvatarGroupItemContext = createContext<AvatarGroupItemContextValue | undefined>(undefined);

const useAvatarGroupItemContext = () => {
    const context = useContext(AvatarGroupItemContext);
    if (context === undefined) {
        throw new Error(
            'AvatarGroupItemContext is missing. AvatarGroup.Item must be placed within <AvatarGroup.Root>.',
        );
    }
    return context;
};

const DIMENSION = { sm: '$300', md: '$400', lg: '$500', xl: '$600' } as const;
const OVERLAP = { sm: '-$075', md: '-$075', lg: '-$100', xl: '-$150' } as const;

// "+N" sits under the last avatar, so its text starts past the overlap and the separator.
const OVERFLOW_PADDING = {
    sm: { paddingInlineStart: '$100', paddingInlineEnd: '$025' },
    md: { paddingInlineStart: '$100', paddingInlineEnd: '$050' },
    lg: { paddingInlineStart: '$150', paddingInlineEnd: '$050' },
    xl: { paddingInlineStart: '$200', paddingInlineEnd: '$050' },
} as const;

// Drawn outside the box, so neither the avatar size nor the overlap changes.
const SEPARATOR = '0 0 0 2px var(--vapor-color-background-canvas-base)';

const getVisibleCount = (total: number, max: number | undefined) => {
    if (max === undefined || Number.isNaN(max)) return total;

    return Math.min(total, Math.max(1, Math.floor(max)));
};

/* -----------------------------------------------------------------------------------------------*/

export const AvatarGroupRoot = ({
    // functional
    max,
    'aria-label': ariaLabel,

    // variants
    size = 'md',
    shape = 'circle',

    // slots
    children,
}: AvatarGroupRoot.Props) => {
    const items = Children.toArray(children).filter(isValidElement);
    const visibleItems = items.slice(0, getVisibleCount(items.length, max));
    const hiddenCount = items.length - visibleItems.length;

    return (
        <Box
            role="group"
            aria-label={ariaLabel}
            $css={{ display: 'inline-flex', isolation: 'isolate', verticalAlign: 'top' }}
        >
            {visibleItems.map((item, index) => (
                <AvatarGroupItemContext.Provider
                    key={item.key}
                    value={{ size, shape, zIndex: visibleItems.length - index }}
                >
                    {item}
                </AvatarGroupItemContext.Provider>
            ))}
            {hiddenCount > 0 && <Overflow count={hiddenCount} size={size} shape={shape} />}
        </Box>
    );
};

export interface AvatarGroupRootProps {
    /**
     * 표시할 아바타의 최대 개수를 지정한다. 넘는 아바타는 숨기고 남은 수를 "+N"으로 표시한다.
     * 지정하지 않으면 모두 표시한다. 1보다 작으면 1로, 소수는 내림한 값으로 처리한다.
     * `AvatarGroup.Item`을 `AvatarGroup.Root`의 직접 자식으로 두어야 개수를 정확히 센다.
     * @example
     * <AvatarGroup.Root max={3} />
     */
    max?: number;

    /**
     * 묶음 전체의 이름을 지정한다. 스크린 리더가 어떤 사람들의 묶음인지 읽는다.
     * @example
     * <AvatarGroup.Root aria-label="프로젝트 참여자" />
     */
    'aria-label'?: string;

    /**
     * 묶음에 속한 모든 아바타의 크기를 변경한다. 겹치는 폭도 크기에 맞춰 바뀐다.
     * @default "md"
     */
    size?: AvatarProps['size'];

    /**
     * 묶음에 속한 모든 아바타의 모양을 변경한다. 사람은 circle, 조직이나 그룹은 square를 사용한다.
     * @default "circle"
     */
    shape?: AvatarProps['shape'];

    /**
     * 표시할 `AvatarGroup.Item`을 순서대로 나열한다. 앞에 놓인 아바타가 위에 쌓인다.
     * @example
     * <AvatarGroup.Root aria-label="프로젝트 참여자">
     *     <AvatarGroup.Item src="..." alt="김하늘" />
     *     <AvatarGroup.Item alt="이바다" />
     * </AvatarGroup.Root>
     */
    children?: ReactNode;
}

export namespace AvatarGroupRoot {
    export type Props = AvatarGroupRootProps;
}

/* -----------------------------------------------------------------------------------------------*/

export const AvatarGroupItem = ({ src, alt }: AvatarGroupItem.Props) => {
    const { size, shape, zIndex } = useAvatarGroupItemContext();

    return (
        <Avatar.Root
            // Without a photo only the initial is rendered as text, so the full name is set here.
            role="img"
            aria-label={alt}
            src={src}
            alt={alt}
            size={size}
            shape={shape}
            $css={{
                zIndex,
                boxShadow: SEPARATOR,
                marginInlineStart: { default: OVERLAP[size], _firstChild: '$000' },
            }}
        />
    );
};

export interface AvatarGroupItemProps {
    /**
     * 프로필 사진의 주소를 지정한다. 사진이 없거나 불러오지 못하면 `alt`의 첫 글자를 표시한다.
     */
    src?: AvatarProps['src'];

    /**
     * 사람이나 조직의 이름을 지정한다. 스크린 리더가 사진 유무와 관계없이 이 이름을 읽는다.
     */
    alt: string;
}

export namespace AvatarGroupItem {
    export type Props = AvatarGroupItemProps;
}

/* -----------------------------------------------------------------------------------------------*/

interface OverflowProps {
    count: number;
    size: Size;
    shape: Shape;
}

const Overflow = ({ count, size, shape }: OverflowProps) => (
    <Avatar.Root
        role="img"
        // Voice control matches the visible "+N", so the name has to include it.
        aria-label={`+${count}, 외 ${count}명`}
        size={size}
        shape={shape}
        $css={{
            width: 'auto',
            minWidth: DIMENSION[size],
            // A wide "+N" would turn Avatar's 50% radius into an ellipse.
            borderRadius: shape === 'circle' ? '9999px' : undefined,
            marginInlineStart: OVERLAP[size],
            boxShadow: SEPARATOR,
        }}
    >
        <Avatar.FallbackPrimitive
            $css={{
                position: 'static',
                flex: 1,
                backgroundColor: '$basic-gray-300',
                color: '$fg-normal-200',
                ...OVERFLOW_PADDING[size],
            }}
        >
            +{count}
        </Avatar.FallbackPrimitive>
    </Avatar.Root>
);
