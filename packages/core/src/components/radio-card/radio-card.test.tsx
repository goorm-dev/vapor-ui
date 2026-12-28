import { render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { RadioGroup } from '../radio-group';
import { RadioCard } from './radio-card';

describe('RadioCard', () => {
    describeConformance(<RadioCard value="a" aria-label="Option A" />, () => ({
        refInstanceof: HTMLSpanElement,
        render: (node) => render(<RadioGroup.Root aria-label="Options">{node}</RadioGroup.Root>),
    }));
});
