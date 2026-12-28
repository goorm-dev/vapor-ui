import { describeConformance } from '~/test-utils/describe-conformance';

import { Form } from './form';

describe('Form', () => {
    describeConformance(<Form />, () => ({
        refInstanceof: HTMLFormElement,
    }));
});
