'use client';

import { useState } from 'react';

import { Box, Button, Skeleton, Text, VStack } from '@vapor-ui/core';

export default function SkeletonLoading() {
    const [isLoading, setIsLoading] = useState(true);

    return (
        <VStack $css={{ gap: '$200', alignItems: 'flex-start' }}>
            <Button size="sm" variant="outline" onClick={() => setIsLoading((prev) => !prev)}>
                {isLoading ? '로딩 끝내기' : '다시 불러오기'}
            </Button>

            {/* Keep the live region mounted and change only its text, so screen readers announce it. */}
            <span role="status" className="sr-only">
                {isLoading ? '게시글을 불러오는 중입니다.' : '게시글을 불러왔습니다.'}
            </span>

            <Box aria-busy={isLoading} $css={{ width: '320px' }}>
                {isLoading ? (
                    <VStack $css={{ gap: '$075' }}>
                        <Skeleton size="sm" />
                        <Skeleton size="sm" $css={{ width: '90%' }} />
                        <Skeleton size="sm" $css={{ width: '75%' }} />
                    </VStack>
                ) : (
                    <Text typography="body2">
                        Skeleton은 화면 낭독기에서 숨겨지고, 로딩 상태는 별도 status 영역이
                        알립니다.
                    </Text>
                )}
            </Box>
        </VStack>
    );
}
