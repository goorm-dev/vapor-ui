import { Link } from '@vapor-ui/composites';
import NextLink from 'next/link';

export default function Demo() {
    return <Link render={<NextLink href="/docs/composites/link" />}>Next.js Link로 이동</Link>;
}
