import { render } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Callout } from '.';

const CALLOUT_CONTENT = 'This is a callout message';

const CalloutTest = (props: Callout.Root.Props) => {
    return <Callout.Root {...props}>{CALLOUT_CONTENT}</Callout.Root>;
};

describe('Callout', () => {
    describeConformance(<Callout.Root>Callout message</Callout.Root>, () => ({
        refInstanceof: HTMLDivElement,
    }));
    describeConformance(<Callout.Icon />, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) =>
            render(
                <Callout.Root>
                    {node}
                    Callout message
                </Callout.Root>,
            ),
    }));

    it('should have no a11y violations', async () => {
        const rendered = render(<CalloutTest />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });
});
