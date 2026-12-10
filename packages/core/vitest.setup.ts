import '@testing-library/jest-dom/vitest';

import { expect } from 'vitest';
import * as axeMatchers from 'vitest-axe/matchers';

import { installConsoleGuard } from './src/test-utils/console';

expect.extend(axeMatchers);
installConsoleGuard();
