import { describeConformance } from '~/test-utils/describe-conformance';

import { Text } from './text';

describe('Text', () => {
    describeConformance(<Text>Text</Text>, () => ({
        refInstanceof: HTMLSpanElement,
    }));
});
