import { format } from '@vitest/utils/display';
import { beforeEach } from 'vitest';

type ConsoleLevel = 'error' | 'warn';

export interface ConsoleCall {
    level: ConsoleLevel;
    message: string;
    args: unknown[];
}

export interface ConsoleExpectation {
    level: ConsoleLevel;
    pattern: string | RegExp;
    calls: unknown[][];
}

type ConsolePattern = Pick<ConsoleExpectation, 'level' | 'pattern'>;

const matches = ({ level, pattern }: ConsolePattern, call: ConsoleCall) => {
    if (level !== call.level) return false;
    if (typeof pattern === 'string') return call.message.includes(pattern);

    pattern.lastIndex = 0;
    return pattern.test(call.message);
};

export const findConsoleViolations = (calls: ConsoleCall[], expectations: ConsolePattern[]) => [
    ...calls
        .filter((call) => !expectations.some((expectation) => matches(expectation, call)))
        .map((call) => `Unexpected console.${call.level}: ${call.message}`),
    ...expectations
        .filter((expectation) => !calls.some((call) => matches(expectation, call)))
        .map(
            ({ level, pattern }) =>
                `Expected console.${level} matching ${String(pattern)}, but it was never called`,
        ),
];

let installed = false;
const replaced = new Set<ConsoleLevel>();
let inTest = false;
let recorded: ConsoleCall[] = [];
let expectations: ConsoleExpectation[] = [];

const realSetTimeout = setTimeout;

export const nextMacrotask = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

const record =
    (level: ConsoleLevel) =>
    (...args: unknown[]) => {
        const call: ConsoleCall = { level, message: format(...args), args };

        if (!inTest)
            throw new Error(`Console guard, outside any test: console.${level}: ${call.message}`);

        recorded.push(call);
        for (const expectation of expectations) {
            if (matches(expectation, call)) expectation.calls.push(args);
        }
    };

const guard = { error: record('error'), warn: record('warn') };
const LEVELS = ['error', 'warn'] as const;

const markReplaced = (level: ConsoleLevel) => () => {
    if (!inTest) throw new Error(`Console guard, outside any test: console.${level} was replaced`);
    replaced.add(level);
};

const guardConsole = () => {
    for (const level of LEVELS) {
        Object.defineProperty(console, level, {
            // React's disableLogs() redefines console methods. A non-configurable property makes it
            // throw, which silently empties errorInfo.componentStack.
            configurable: true,
            enumerable: true,
            get: () => guard[level],
            set: markReplaced(level),
        });
    }
};

export const installConsoleGuard = () => {
    guardConsole();
    installed = true;

    beforeEach(({ onTestFinished }) => {
        guardConsole();
        replaced.clear();
        recorded = [];
        expectations = [];
        inTest = true;

        // onTestFinished runs after afterEach and in reverse order, so registering here first
        // makes the check the very last step and still records what cleanup callbacks log.
        onTestFinished(check);
    });

    const check = async () => {
        await nextMacrotask();
        inTest = false;

        const violations = findConsoleViolations(recorded, expectations);
        for (const level of LEVELS) {
            if (replaced.has(level) || console[level] !== guard[level]) {
                violations.push(
                    `console.${level} was replaced during the test, which hides calls from the guard`,
                );
            }
        }
        if (violations.length === 0) return;

        throw new Error(`Console guard:\n${violations.map((line) => `- ${line}`).join('\n')}`);
    };
};

const expectConsole = (level: ConsoleLevel, pattern: string | RegExp) => {
    if (!installed || !inTest) {
        throw new Error(
            `expectConsole${level === 'error' ? 'Error' : 'Warn'} must run inside a test.`,
        );
    }

    const declared: ConsolePattern = { level, pattern };
    const expectation: ConsoleExpectation = {
        ...declared,
        calls: recorded.filter((call) => matches(declared, call)).map(({ args }) => args),
    };
    expectations.push(expectation);

    return { calls: expectation.calls };
};

export const expectConsoleError = (pattern: string | RegExp) => expectConsole('error', pattern);

export const expectConsoleWarn = (pattern: string | RegExp) => expectConsole('warn', pattern);
