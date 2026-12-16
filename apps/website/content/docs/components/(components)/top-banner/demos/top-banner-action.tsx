import { Button, HStack, TopBanner } from '@vapor-ui/core';

export default function TopBannerAction() {
    return (
        <TopBanner.Root colorPalette="contrast">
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
                    <span>A new version of the editor is available.</span>
                    <Button colorPalette="secondary" onClick={() => window.location.reload()}>
                        Reload
                    </Button>
                </HStack>
                <TopBanner.Close />
            </HStack>
        </TopBanner.Root>
    );
}
