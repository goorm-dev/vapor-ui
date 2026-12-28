import { cleanup, render } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Card } from '.';

const CardTest = (props: Card.Root.Props) => {
    return (
        <Card.Root {...props}>
            <Card.Header>Card Header</Card.Header>
            <Card.Body>Card Body</Card.Body>
            <Card.Footer>Card Footer</Card.Footer>
        </Card.Root>
    );
};

describe('Card', () => {
    describeConformance(<Card.Root />, () => ({
        refInstanceof: HTMLDivElement,
    }));
    describeConformance(<Card.Header>Card Header</Card.Header>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) => render(<Card.Root>{node}</Card.Root>),
    }));
    describeConformance(<Card.Body>Card Body</Card.Body>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) => render(<Card.Root>{node}</Card.Root>),
    }));
    describeConformance(<Card.Footer>Card Footer</Card.Footer>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) => render(<Card.Root>{node}</Card.Root>),
    }));

    afterEach(cleanup);

    it('should have no a11y violations', async () => {
        const rendered = render(<CardTest />);
        const result = await axe(rendered.container);

        expect(result).toHaveNoViolations();
    });
});
