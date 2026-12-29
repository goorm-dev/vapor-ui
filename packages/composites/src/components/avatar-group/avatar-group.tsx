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

const OVERLAP = { sm: '-$075', md: '-$075', lg: '-$100', xl: '-$150' } as const;

// Drawn outside the box, so neither the avatar size nor the overlap changes.
const SEPARATOR = '0 0 0 2px var(--vapor-color-background-canvas-base)';

/* -----------------------------------------------------------------------------------------------*/

export const AvatarGroupRoot = ({
    // functional
    'aria-label': ariaLabel,

    // variants
    size = 'md',
    shape = 'circle',

    // slots
    children,
}: AvatarGroupRoot.Props) => {
    const items = Children.toArray(children).filter(isValidElement);

    return (
        <Box
            role="group"
            aria-label={ariaLabel}
            $css={{ display: 'inline-flex', isolation: 'isolate', verticalAlign: 'top' }}
        >
            {items.map((item, index) => (
                <AvatarGroupItemContext.Provider
                    key={item.key}
                    value={{ size, shape, zIndex: items.length - index }}
                >
                    {item}
                </AvatarGroupItemContext.Provider>
            ))}
        </Box>
    );
};

export interface AvatarGroupRootProps {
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
