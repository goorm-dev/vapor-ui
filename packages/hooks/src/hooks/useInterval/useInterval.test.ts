import { renderHook } from '@testing-library/react';

import useInterval from './useInterval';
import type { Delay } from './useInterval.types';

describe('useInterval', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('calls the callback once per delay', () => {
        const callback = vi.fn();
        renderHook(() => useInterval(callback, 1000));

        vi.advanceTimersByTime(999);
        expect(callback).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        expect(callback).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(2000);
        expect(callback).toHaveBeenCalledTimes(3);
    });

    it('never calls the callback while the delay is null', () => {
        const callback = vi.fn();
        renderHook(() => useInterval(callback, null));

        vi.advanceTimersByTime(10_000);

        expect(callback).not.toHaveBeenCalled();
    });

    it('pauses when the delay becomes null and resumes when it is a number again', () => {
        const callback = vi.fn();
        const { rerender } = renderHook(
            ({ delay }: { delay: Delay }) => useInterval(callback, delay),
            {
                initialProps: { delay: 1000 as Delay },
            },
        );

        vi.advanceTimersByTime(1000);
        expect(callback).toHaveBeenCalledTimes(1);

        rerender({ delay: null });
        vi.advanceTimersByTime(5000);
        expect(callback).toHaveBeenCalledTimes(1);

        rerender({ delay: 1000 });
        vi.advanceTimersByTime(1000);
        expect(callback).toHaveBeenCalledTimes(2);
    });

    it('restarts on the new period when the delay changes', () => {
        const callback = vi.fn();
        const { rerender } = renderHook(({ delay }) => useInterval(callback, delay), {
            initialProps: { delay: 1000 },
        });

        vi.advanceTimersByTime(600);
        rerender({ delay: 500 });

        // The 1000 ms timer would fire here if it were still running.
        vi.advanceTimersByTime(400);
        expect(callback).not.toHaveBeenCalled();

        vi.advanceTimersByTime(100);
        expect(callback).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(500);
        expect(callback).toHaveBeenCalledTimes(2);
    });

    it('calls the latest callback without restarting the timer when the callback changes', () => {
        const first = vi.fn();
        const second = vi.fn();
        const { rerender } = renderHook(({ callback }) => useInterval(callback, 1000), {
            initialProps: { callback: first },
        });

        vi.advanceTimersByTime(600);
        rerender({ callback: second });

        // A restarted timer would not fire until 1600 ms.
        vi.advanceTimersByTime(400);

        expect(second).toHaveBeenCalledTimes(1);
        expect(first).not.toHaveBeenCalled();
    });

    it('runs with a delay of 0, which is not the same as null', async () => {
        // A fake clock never moves past a zero-delay interval, so this one runs on the real clock.
        vi.useRealTimers();
        const callback = vi.fn();
        const { unmount } = renderHook(() => useInterval(callback, 0));

        await vi.waitFor(() => expect(callback.mock.calls.length).toBeGreaterThan(1));

        unmount();
    });

    it('stops calling the callback after unmount', () => {
        const callback = vi.fn();
        const { unmount } = renderHook(() => useInterval(callback, 1000));

        vi.advanceTimersByTime(1000);
        expect(callback).toHaveBeenCalledTimes(1);

        unmount();
        vi.advanceTimersByTime(5000);

        expect(callback).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });
});
