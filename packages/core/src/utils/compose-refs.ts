type PossibleRef<T> = React.Ref<T | null> | undefined;

function setRef<T>(ref: PossibleRef<T>, value: T) {
    if (typeof ref === 'function') {
        ref(value);
    } else if (ref !== null && ref !== undefined) {
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- replace with RefObject (VAPOR-408)
        (ref as React.MutableRefObject<T>).current = value;
    }
}

export function composeRefs<T>(...refs: PossibleRef<T>[]): (node: T | null) => void {
    return (node) => {
        for (const ref of refs) {
            setRef(ref, node);
        }
    };
}
