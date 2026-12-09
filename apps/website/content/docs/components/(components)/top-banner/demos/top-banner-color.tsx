import { TopBanner, VStack } from '@vapor-ui/core';

export default function TopBannerColor() {
    return (
        <VStack $css={{ gap: '$100', width: '100%' }}>
            <TopBanner.Root colorPalette="primary">
                <TopBanner.Label>primary</TopBanner.Label>
                <TopBanner.Close />
            </TopBanner.Root>
            <TopBanner.Root colorPalette="danger">
                <TopBanner.Label>danger</TopBanner.Label>
                <TopBanner.Close />
            </TopBanner.Root>
            <TopBanner.Root colorPalette="contrast">
                <TopBanner.Label>contrast</TopBanner.Label>
                <TopBanner.Close />
            </TopBanner.Root>
        </VStack>
    );
}
