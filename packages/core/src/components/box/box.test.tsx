import { describeConformance } from '~/test-utils/describe-conformance';

import { Box } from './box';

describe('Box', () => {
    describeConformance(<Box>Content</Box>, () => ({
        refInstanceof: HTMLDivElement,
    }));
});
