import type { ConsoleCall, ConsoleExpectation } from './console.ts';
import { expectConsoleError, expectConsoleWarn, findConsoleViolations } from './console.ts';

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
) => ({ level, pattern });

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

    it('matches a string as a substring', () => {
        expect(
            findConsoleViolations(
                [call('warn', 'this is deprecated now')],
                [expectation('warn', 'deprecated')],
            ),
        ).toEqual([]);
    });

    it('matches a RegExp, including one with the global flag', () => {
        expect(
            findConsoleViolations(
                [call('error', 'code 1'), call('error', 'code 2')],
                [expectation('error', /code \d+/g)],
            ),
        ).toEqual([]);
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

    it('returns the arguments of a call made before the declaration', () => {
        console.warn('early', 1);

        expect(expectConsoleWarn('early').calls).toEqual([['early', 1]]);
    });

    it('gives a call to every expectation that matches it', () => {
        const broad = expectConsoleWarn('deprecated');
        const narrow = expectConsoleWarn('deprecated prop foo');

        console.warn('deprecated prop foo');

        expect(broad.calls).toEqual([['deprecated prop foo']]);
        expect(narrow.calls).toEqual([['deprecated prop foo']]);
    });

    it('collects a warning an onTestFinished callback logs', ({ onTestFinished }) => {
        expectConsoleWarn('cleanup');

        onTestFinished(() => console.warn('cleanup'));
    });

    it('matches the message with printf directives filled in', () => {
        const { calls } = expectConsoleWarn('styled value 100%');

        console.warn('%cstyled %s 100%%', 'color: red', 'value');

        expect(calls).toHaveLength(1);
    });

    it('collects every call a global RegExp matches', () => {
        const { calls } = expectConsoleError(/code \d+/g);

        console.error('code 1');
        console.error('code 2');

        expect(calls).toHaveLength(2);
    });
});

describe('console guard outside a test', () => {
    beforeAll(() => {
        expect(() => console.error('x')).toThrow(/outside any test/);
        expect(() => expectConsoleError('x')).toThrow(/must run inside a test/);
        expect(() => {
            console.warn = () => {};
        }).toThrow(/outside any test/);
    });

    it('lets beforeAll assert that the guard throws outside a test', () => {});
});

describe('console guard holes', () => {
    it.fails('fails a test that replaces console.error', () => {
        console.error = () => {};
    });

    it('restores console.error after a test replaced it', () => {
        expect(() => expectConsoleError('restored')).not.toThrow();
        console.error('restored');
    });

    it.fails('fails a test that replaces console.error and restores it', () => {
        const original = console.error;

        console.error = () => {};
        console.error = original;
    });

    it.fails('fails a test whose expectConsoleWarn never matches', () => {
        expectConsoleWarn('never logged');
    });

    it.fails('fails a test whose zero-delay timer logs an undeclared error', () => {
        setTimeout(() => console.error('leaked'), 0);
    });
});
