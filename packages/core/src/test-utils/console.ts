import { format } from 'node:util';
import { afterEach, beforeEach } from 'vitest';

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
 * Every expectation of the call's level that matches it collects the call's arguments.
 */
export const findConsoleViolations = (
    calls: ConsoleCall[],
    expectations: ConsoleExpectation[],
): string[] => {
    const violations: string[] = [];

    for (const expectation of expectations) expectation.calls.length = 0;

    for (const call of calls) {
        const matched = expectations.filter(
            ({ level, pattern }) => level === call.level && matches(pattern, call.message),
        );

        for (const expectation of matched) expectation.calls.push(call.args);
        if (matched.length === 0)
            violations.push(`Unexpected console.${call.level}: ${call.message}`);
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

// Captured before any test can install fake timers.
const realSetTimeout = setTimeout;

const record =
    (level: ConsoleLevel) =>
    (...args: unknown[]) => {
        const message = format(...args);

        // Outside a test no hook is left to report the call, e.g. at module load, in a file whose
        // tests are all skipped, or after the last afterAll. Throwing fails the file or the run.
        if (!inTest)
            throw new Error(`Console guard, outside any test: console.${level}: ${message}`);

        recorded.push({ level, message, args });
        findConsoleViolations(recorded, expectations);
    };

const guard = { error: record('error'), warn: record('warn') };
const LEVELS = ['error', 'warn'] as const;

/**
 * Fails any test that calls `console.error` or `console.warn` without declaring it.
 * Reassigns the methods before every test, so a spy or assignment in one test cannot switch the guard off for the next.
 */
export const installConsoleGuard = () => {
    Object.assign(console, guard);
    installed = true;

    beforeEach(() => {
        Object.assign(console, guard);
        recorded = [];
        expectations = [];
        inTest = true;
    });

    afterEach(async () => {
        // One macrotask turn catches a leak from setTimeout(fn, 0) or an unflushed React update.
        // A longer timer still lands in a later test; per-test attribution needs async context tracking.
        await new Promise((resolve) => realSetTimeout(resolve, 0));
        inTest = false;

        const violations = findConsoleViolations(recorded, expectations);
        for (const level of LEVELS) {
            if (console[level] !== guard[level]) {
                violations.push(
                    `console.${level} was replaced during the test, which hides calls from the guard`,
                );
            }
        }
        if (violations.length === 0) return;

        throw new Error(`Console guard:\n${violations.map((line) => `- ${line}`).join('\n')}`);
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
