import { describeConformance } from '~/test-utils/describe-conformance';

import { Flex } from './flex';

describe('Flex', () => {
    describeConformance(<Flex>Content</Flex>, () => ({
        refInstanceof: HTMLDivElement,
    }));
});
