import { Link } from '@vapor-ui/composites';
import { HStack } from '@vapor-ui/core';

export default function Demo() {
    return (
        <HStack $css={{ gap: '$300' }}>
            <Link href="/docs/composites/link" variant="accent">
                Accent
            </Link>
            <Link href="/docs/composites/link" variant="default">
                Default
            </Link>
        </HStack>
    );
}
