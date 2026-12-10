import { Link } from '@vapor-ui/composites';
import { VStack } from '@vapor-ui/core';

export default function Demo() {
    return (
        <VStack $css={{ gap: '$100', alignItems: 'flex-start' }}>
            <Link href="/docs/composites/link" typography="heading6">
                heading6
            </Link>
            <Link href="/docs/composites/link" typography="body1">
                body1
            </Link>
            <Link href="/docs/composites/link" typography="body3">
                body3
            </Link>
        </VStack>
    );
}
