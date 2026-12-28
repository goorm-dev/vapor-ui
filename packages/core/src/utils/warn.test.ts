import { expectConsoleWarn } from '@repo/test-utils/console';

import { warn } from './warn';

describe('warn', () => {
    it('warns once per message', () => {
        const { calls } = expectConsoleWarn('Vapor UI: same message');

        warn('same message');
        warn('same message');

        expect(calls).toEqual([['Vapor UI: same message']]);
    });

    it('warns for each distinct message', () => {
        const { calls } = expectConsoleWarn('Vapor UI: ');

        warn('first message');
        warn('second message');

        expect(calls).toEqual([['Vapor UI: first message'], ['Vapor UI: second message']]);
    });
});
