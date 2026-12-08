import { format } from 'node:util';
import { afterAll, afterEach, beforeEach } from 'vitest';

type ConsoleLevel = 'error' | 'warn';

export interface ConsoleCall {
    level: ConsoleLevel;
    message: string;
    args: unknown[];
}

export interface ConsoleExpectation {
    level: ConsoleLevel;
    pattern: string | RegExp;
    /** Arguments of every call this expectation matched. Rebuilt by every `findConsoleViolations` run, so the array stays live while the test emits. */
    calls: unknown[][];
}

const matches = (pattern: string | RegExp, message: string) => {
    if (typeof pattern === 'string') return message.includes(pattern);

    pattern.lastIndex = 0;
    return pattern.test(message);
};

/**
 * Returns the calls no expectation declared and the expectations no call matched.
 * A call belongs to the first expectation of its level that matches; that expectation collects its arguments.
 */
export const findConsoleViolations = (
    calls: ConsoleCall[],
    expectations: ConsoleExpectation[],
): string[] => {
    const violations: string[] = [];

    for (const expectation of expectations) expectation.calls.length = 0;

    for (const call of calls) {
        const expectation = expectations.find(
            ({ level, pattern }) => level === call.level && matches(pattern, call.message),
        );

        if (expectation) expectation.calls.push(call.args);
        else violations.push(`Unexpected console.${call.level}: ${call.message}`);
    }

    for (const { level, pattern, calls: matched } of expectations) {
        if (matched.length === 0) {
            violations.push(
                `Expected console.${level} matching ${String(pattern)}, but it was never called`,
            );
        }
    }

    return violations;
};

let installed = false;
let inTest = false;
let recorded: ConsoleCall[] = [];
let expectations: ConsoleExpectation[] = [];
const stray: ConsoleCall[] = [];

const record =
    (level: ConsoleLevel) =>
    (...args: unknown[]) => {
        const call = { level, message: format(...args), args };

        if (!inTest) {
            stray.push(call);
            return;
        }

        recorded.push(call);
        findConsoleViolations(recorded, expectations);
    };

/**
 * Fails any test that calls `console.error` or `console.warn` without declaring it.
 * Replaces the methods by assignment, so `vi.restoreAllMocks()` cannot switch the guard off.
 */
export const installConsoleGuard = () => {
    console.error = record('error');
    console.warn = record('warn');
    installed = true;

    beforeEach(() => {
        recorded = [];
        expectations = [];
        inTest = true;
    });

    afterEach(() => {
        inTest = false;

        const violations = findConsoleViolations(recorded, expectations);
        if (violations.length === 0) return;

        throw new Error(`Console guard:\n${violations.map((line) => `- ${line}`).join('\n')}`);
    });

    afterAll(() => {
        if (stray.length === 0) return;

        const lines = stray.map(
            ({ level, message }) => `- Unexpected console.${level}: ${message}`,
        );
        stray.length = 0;
        throw new Error(`Console guard, outside any test:\n${lines.join('\n')}`);
    });
};

const expectConsole = (level: ConsoleLevel, pattern: string | RegExp) => {
    if (!installed || !inTest) {
        throw new Error(
            `expectConsole${level === 'error' ? 'Error' : 'Warn'} must run inside a test.`,
        );
    }

    const expectation: ConsoleExpectation = { level, pattern, calls: [] };
    expectations.push(expectation);
    findConsoleViolations(recorded, expectations);

    return { calls: expectation.calls };
};

/** Declares that the current test calls `console.error` with a matching message at least once. */
export const expectConsoleError = (pattern: string | RegExp) => expectConsole('error', pattern);

/** Declares that the current test calls `console.warn` with a matching message at least once. */
export const expectConsoleWarn = (pattern: string | RegExp) => expectConsole('warn', pattern);
