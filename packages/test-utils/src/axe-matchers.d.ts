import type { AxeMatchers } from 'vitest-axe/matchers';

// vitest-axe/extend-expect augments the vitest copy that pnpm links under vitest-axe, which is a different peer variant from this package's copy.
declare module 'vitest' {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
    interface Matchers<T = any> extends AxeMatchers {}
}
