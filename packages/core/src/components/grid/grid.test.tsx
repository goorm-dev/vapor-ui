import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Grid } from '.';

describe('Grid', () => {
    describeConformance(<Grid.Root>Content</Grid.Root>, () => ({
        refInstanceof: HTMLDivElement,
    }));
    describeConformance(<Grid.Item>Item</Grid.Item>, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) => render(<Grid.Root>{node}</Grid.Root>),
    }));
});
