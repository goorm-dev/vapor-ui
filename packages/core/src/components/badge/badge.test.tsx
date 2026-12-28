import { cleanup, render } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Badge } from './badge';

const BadgeTest = (props: Badge.Props) => {
    return <Badge {...props}>Badge</Badge>;
};

describe('Badge', () => {
    describeConformance(<Badge>Badge</Badge>, () => ({
        refInstanceof: HTMLSpanElement,
    }));

    afterEach(cleanup);

    it('should have no a11y violations', async () => {
        const rendered = render(<BadgeTest />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });
});
