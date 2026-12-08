import type { ConsoleCall, ConsoleExpectation } from './console';
import { expectConsoleError, expectConsoleWarn, findConsoleViolations } from './console';

const call = (
    level: ConsoleCall['level'],
    message: string,
    args: unknown[] = [message],
): ConsoleCall => ({
    level,
    message,
    args,
});

const expectation = (
    level: ConsoleExpectation['level'],
    pattern: ConsoleExpectation['pattern'],
): ConsoleExpectation => ({ level, pattern, calls: [] });

describe('findConsoleViolations', () => {
    it('reports a call no expectation declared', () => {
        expect(findConsoleViolations([call('error', 'boom')], [])).toEqual([
            'Unexpected console.error: boom',
        ]);
    });

    it('reports an expectation no call matched', () => {
        expect(findConsoleViolations([], [expectation('warn', 'never')])).toEqual([
            'Expected console.warn matching never, but it was never called',
        ]);
    });

    it('matches a string as a substring and collects the call arguments', () => {
        const declared = expectation('warn', 'deprecated');

        expect(
            findConsoleViolations([call('warn', 'this is deprecated now', ['a', 1])], [declared]),
        ).toEqual([]);
        expect(declared.calls).toEqual([['a', 1]]);
    });

    it('matches a RegExp, including one with the global flag', () => {
        const declared = expectation('error', /code \d+/g);

        expect(
            findConsoleViolations([call('error', 'code 1'), call('error', 'code 2')], [declared]),
        ).toEqual([]);
        expect(declared.calls).toHaveLength(2);
    });

    it('does not match a call of another level', () => {
        expect(
            findConsoleViolations([call('warn', 'boom')], [expectation('error', 'boom')]),
        ).toEqual([
            'Unexpected console.warn: boom',
            'Expected console.error matching boom, but it was never called',
        ]);
    });
});

describe('console guard', () => {
    it('lets a declared warning through and returns its arguments', () => {
        const { calls } = expectConsoleWarn(/declared (\w+)/);

        console.warn('declared %s', 'warning');
        console.warn('declared again');

        expect(calls).toEqual([['declared %s', 'warning'], ['declared again']]);
    });

    it('lets a declared error through', () => {
        const { calls } = expectConsoleError('declared error');

        console.error('declared error');

        expect(calls).toHaveLength(1);
    });
});
