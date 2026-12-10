import { TopBanner, VStack } from '@vapor-ui/core';

export default function TopBannerColor() {
    return (
        <VStack $css={{ gap: '$100', width: '100%' }}>
            <TopBanner.Root colorPalette="primary">
                primary
                <TopBanner.Close />
            </TopBanner.Root>
            <TopBanner.Root colorPalette="danger">
                danger
                <TopBanner.Close />
            </TopBanner.Root>
            <TopBanner.Root colorPalette="contrast">
                contrast
                <TopBanner.Close />
            </TopBanner.Root>
        </VStack>
    );
}
