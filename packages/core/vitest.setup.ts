import '@testing-library/jest-dom/vitest';

import { installAxeMatchers } from '@repo/test-utils/axe';
import { installConsoleGuard } from '@repo/test-utils/console';

installAxeMatchers();
installConsoleGuard();
