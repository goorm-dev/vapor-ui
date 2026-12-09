import { HStack, Skeleton, Text, VStack } from '@vapor-ui/core';

// Avatar sizes: sm 24px, md 32px, lg 40px, xl 48px.
const SIZES = [
    { name: 'sm', dimension: '$300', radius: '$200' },
    { name: 'md', dimension: '$400', radius: '$300' },
    { name: 'lg', dimension: '$500', radius: '$400' },
    { name: 'xl', dimension: '$600', radius: '$400' },
] as const;

export default function SkeletonAvatar() {
    return (
        <VStack $css={{ gap: '$200' }}>
            <HStack $css={{ gap: '$200', alignItems: 'center' }}>
                <Text typography="body3" foreground="hint-100" $css={{ width: '80px' }}>
                    circle
                </Text>
                {SIZES.map(({ name, dimension }) => (
                    <Skeleton
                        key={name}
                        shape="rounded"
                        $css={{ width: dimension, height: dimension, flexShrink: 0 }}
                    />
                ))}
            </HStack>
            <HStack $css={{ gap: '$200', alignItems: 'center' }}>
                <Text typography="body3" foreground="hint-100" $css={{ width: '80px' }}>
                    square
                </Text>
                {SIZES.map(({ name, dimension, radius }) => (
                    <Skeleton
                        key={name}
                        $css={{
                            width: dimension,
                            height: dimension,
                            borderRadius: radius,
                            flexShrink: 0,
                        }}
                    />
                ))}
            </HStack>
            <HStack $css={{ gap: '$200', alignItems: 'center' }}>
                <Text typography="body3" foreground="hint-100" $css={{ width: '80px' }}>
                    with label
                </Text>
                <HStack $css={{ display: 'inline-flex', alignItems: 'center', gap: '$100' }}>
                    <Skeleton
                        shape="rounded"
                        $css={{ width: '$400', height: '$400', flexShrink: 0 }}
                    />
                    <Skeleton size="sm" $css={{ width: '5rem' }} />
                </HStack>
            </HStack>
        </VStack>
    );
}
