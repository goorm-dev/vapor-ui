import { Button, TopBanner } from '@vapor-ui/core';

export default function TopBannerLink() {
    return (
        <TopBanner.Root colorPalette="contrast">
            <TopBanner.Label>A new version of the editor is available.</TopBanner.Label>
            <Button
                colorPalette="secondary"
                nativeButton={false}
                // eslint-disable-next-line jsx-a11y/anchor-has-content -- Button fills the anchor with its children.
                render={<a href="#release-notes" />}
            >
                Release notes
            </Button>
        </TopBanner.Root>
    );
}
