import type { ClassNameParams } from './stateful-props';
import { resolveClassName } from './stateful-props';

export function cn(...classNames: (string | undefined)[]): string;
export function cn<State extends object>(
    ...classNames: ClassNameParams<State>[]
): string | ((state: State) => string | undefined);
export function cn<State extends object>(...classNames: ClassNameParams<State>[]) {
    const hasStateResolver = classNames.some((value) => typeof value === 'function');

    if (!hasStateResolver) {
        return classNames.filter(Boolean).join(' ');
    }

    return (state: State) =>
        classNames
            .map((className) => resolveClassName(className, state))
            .filter(Boolean)
            .join(' ');
}
