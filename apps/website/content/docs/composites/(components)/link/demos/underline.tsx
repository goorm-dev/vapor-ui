import { Link } from '@vapor-ui/composites';
import { HStack } from '@vapor-ui/core';

export default function Demo() {
    return (
        <HStack $css={{ gap: '$300' }}>
            <Link href="/docs/composites/link" underline="hover">
                Hover
            </Link>
            <Link href="/docs/composites/link" underline="always">
                Always
            </Link>
            <Link href="/docs/composites/link" underline="none">
                None
            </Link>
        </HStack>
    );
}
