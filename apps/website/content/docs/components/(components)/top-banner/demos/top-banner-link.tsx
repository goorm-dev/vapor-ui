import { Button, HStack, TopBanner } from '@vapor-ui/core';

export default function TopBannerLink() {
    return (
        <TopBanner.Root colorPalette="contrast">
            <HStack $css={{ gap: '$100', alignItems: 'center', justifyContent: 'center' }}>
                <span>A new version of the editor is available.</span>
                <Button
                    colorPalette="secondary"
                    nativeButton={false}
                    // eslint-disable-next-line jsx-a11y/anchor-has-content -- Button fills the anchor with its children.
                    render={<a href="#release-notes" />}
                >
                    Release notes
                </Button>
            </HStack>
        </TopBanner.Root>
    );
}
