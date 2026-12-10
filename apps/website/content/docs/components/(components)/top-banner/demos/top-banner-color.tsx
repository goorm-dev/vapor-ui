import { HStack, TopBanner, VStack } from '@vapor-ui/core';

export default function TopBannerColor() {
    return (
        <VStack $css={{ gap: '$100', width: '100%' }}>
            {(['primary', 'danger', 'contrast'] as const).map((colorPalette) => (
                <TopBanner.Root key={colorPalette} colorPalette={colorPalette}>
                    <HStack $css={{ gap: '$100', alignItems: 'center' }}>
                        <HStack
                            $css={{
                                flex: 1,
                                gap: '$100',
                                justifyContent: 'center',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                            }}
                        >
                            <span>{colorPalette}</span>
                        </HStack>
                        <TopBanner.Close />
                    </HStack>
                </TopBanner.Root>
            ))}
        </VStack>
    );
}
