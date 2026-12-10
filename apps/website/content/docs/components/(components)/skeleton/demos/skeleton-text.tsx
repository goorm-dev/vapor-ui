import { Skeleton, VStack } from '@vapor-ui/core';

export default function SkeletonText() {
    return (
        <VStack $css={{ gap: '$075', maxWidth: '320px' }}>
            <Skeleton size="sm" />
            <Skeleton size="sm" />
            <Skeleton size="sm" $css={{ width: '80%' }} />
        </VStack>
    );
}
