'use client';

import type { ReactElement, RefObject } from 'react';
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Meter as BaseMeter } from '@base-ui/react/meter';

import { useRenderElement } from '~/hooks/use-render-element';
import { useVaporId } from '~/hooks/use-vapor-id';
import { createContext } from '~/libs/create-context';
import { cn } from '~/utils/cn';
import { createSplitProps } from '~/utils/create-split-props';
import { resolveStyles } from '~/utils/resolve-styles';
import type { VaporUIComponentProps } from '~/utils/types';
import { warn } from '~/utils/warn';

import type { IndicatorVariants, TrackVariants } from './meter.css';
import * as styles from './meter.css';

type MeterVariants = TrackVariants & IndicatorVariants;
type MeterSharedProps = MeterVariants;

type MeterContext = MeterSharedProps & {
    registerDescription: (id: string) => () => void;
    /**
     * Set by `Meter.Label` so the root can warn when the meter has no accessible name.
     */
    hasLabelRef: RefObject<boolean>;
};

const [MeterProvider, useMeterContext] = createContext<MeterContext>({
    name: 'Meter',
    hookName: 'useMeterContext',
    providerName: 'MeterProvider',
});

/* -------------------------------------------------------------------------------------------------
 * Meter.Root
 * -----------------------------------------------------------------------------------------------*/

/**
 * Displays a measurement inside a known range, such as disk usage or a score. Renders a `<div>` element.
 */
export const MeterRoot = forwardRef<HTMLDivElement, MeterRoot.Props>((props, ref) => {
    const {
        className,
        min = 0,
        max = 100,
        'aria-describedby': ariaDescribedByProp,
        ...componentProps
    } = resolveStyles(props);
    const [variantProps, otherProps] = createSplitProps<MeterSharedProps>()(componentProps, [
        'type',
        'size',
    ]);

    const hasLabelRef = useRef(false);
    const ariaLabel = otherProps['aria-label'];
    const ariaLabelledBy = otherProps['aria-labelledby'];

    const [descriptionIds, setDescriptionIds] = useState<string[]>([]);
    const registerDescription = useCallback((id: string) => {
        setDescriptionIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
        return () => setDescriptionIds((ids) => ids.filter((each) => each !== id));
    }, []);

    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;

        if (min >= max) {
            warn(
                `Meter received min={${min}} and max={${max}}. \`min\` must be less than \`max\` for the value to be meaningful.`,
            );
        }

        if (!hasLabelRef.current && !ariaLabel && !ariaLabelledBy) {
            warn(
                'Meter has no accessible name. Render a `Meter.Label`, or pass `aria-label` / `aria-labelledby` to `Meter.Root`.',
            );
        }
    }, [min, max, ariaLabel, ariaLabelledBy]);

    const { type, size } = variantProps;
    const contextValue = useMemo<MeterContext>(
        () => ({ size, type, registerDescription, hasLabelRef }),
        [size, type, registerDescription],
    );

    const ariaDescribedBy =
        [ariaDescribedByProp, ...descriptionIds].filter(Boolean).join(' ') || undefined;

    return (
        <MeterProvider value={contextValue}>
            <BaseMeter.Root
                ref={ref}
                min={min}
                max={max}
                aria-describedby={ariaDescribedBy}
                className={cn(styles.root, className)}
                {...otherProps}
            />
        </MeterProvider>
    );
});
MeterRoot.displayName = 'Meter.Root';

/* -------------------------------------------------------------------------------------------------
 * Meter.Label
 * -----------------------------------------------------------------------------------------------*/

/**
 * Names the meter for assistive technology and shows that name on screen. Renders a `<span>` element.
 */
export const MeterLabel = forwardRef<HTMLSpanElement, MeterLabel.Props>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);
    const { hasLabelRef } = useMeterContext();

    useEffect(() => {
        hasLabelRef.current = true;

        return () => {
            hasLabelRef.current = false;
        };
    }, [hasLabelRef]);

    return (
        <BaseMeter.Label ref={ref} className={cn(styles.label, className)} {...componentProps} />
    );
});
MeterLabel.displayName = 'Meter.Label';

/* -------------------------------------------------------------------------------------------------
 * Meter.TrackPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Represents the full range of the meter without any indicator inside. Renders a `<div>` element.
 */
export const MeterTrackPrimitive = forwardRef<HTMLDivElement, MeterTrackPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);
        const { size } = useMeterContext();

        return (
            <BaseMeter.Track
                ref={ref}
                className={cn(styles.track({ size }), className)}
                {...componentProps}
            />
        );
    },
);
MeterTrackPrimitive.displayName = 'Meter.TrackPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Meter.IndicatorPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Fills the portion of the track that corresponds to the current value. Renders a `<div>` element.
 */
export const MeterIndicatorPrimitive = forwardRef<HTMLDivElement, MeterIndicatorPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);
        const { type } = useMeterContext();

        return (
            <BaseMeter.Indicator
                ref={ref}
                className={cn(styles.indicator({ type }), className)}
                {...componentProps}
            />
        );
    },
);
MeterIndicatorPrimitive.displayName = 'Meter.IndicatorPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Meter.Track
 * -----------------------------------------------------------------------------------------------*/

/**
 * Combines `Meter.TrackPrimitive` and `Meter.IndicatorPrimitive` into a single part. Use `indicatorElement` to replace the indicator. Renders a `<div>` element.
 */
export const MeterTrack = forwardRef<HTMLDivElement, MeterTrack.Props>((props, ref) => {
    const { indicatorElement, ...componentProps } = props;

    return (
        <MeterTrackPrimitive ref={ref} {...componentProps}>
            {indicatorElement ?? <MeterIndicatorPrimitive />}
        </MeterTrackPrimitive>
    );
});
MeterTrack.displayName = 'Meter.Track';

/* -------------------------------------------------------------------------------------------------
 * Meter.Value
 * -----------------------------------------------------------------------------------------------*/

/**
 * Shows the formatted value as text, hidden from assistive technology to avoid a duplicate announcement. Renders a `<span>` element.
 */
export const MeterValue = forwardRef<HTMLSpanElement, MeterValue.Props>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    return (
        <BaseMeter.Value ref={ref} className={cn(styles.value, className)} {...componentProps} />
    );
});
MeterValue.displayName = 'Meter.Value';

/* -------------------------------------------------------------------------------------------------
 * Meter.Description
 * -----------------------------------------------------------------------------------------------*/

/**
 * Describes the meter's current state. Linked to the meter through `aria-describedby`, so screen readers announce it as plain text: the `meter` role makes its children presentational, which drops semantics such as links or emphasis. Renders a `<span>` element.
 */
export const MeterDescription = forwardRef<HTMLSpanElement, MeterDescription.Props>(
    (props, ref) => {
        const { id: idProp, render, className, ...componentProps } = resolveStyles(props);
        const { type, registerDescription } = useMeterContext();

        const id = useVaporId(idProp);

        useEffect(() => registerDescription(id), [id, registerDescription]);

        return useRenderElement({
            ref,
            render,
            defaultTagName: 'span',
            props: {
                id,
                className: cn(styles.description({ type }), className),
                ...componentProps,
            },
        });
    },
);
MeterDescription.displayName = 'Meter.Description';

/* -----------------------------------------------------------------------------------------------*/

export namespace MeterRoot {
    export type State = BaseMeter.Root.State;
    export type Props = VaporUIComponentProps<typeof BaseMeter.Root, State> & MeterSharedProps;
}

export namespace MeterLabel {
    export type State = BaseMeter.Label.State;
    export type Props = VaporUIComponentProps<typeof BaseMeter.Label, State>;
}

export namespace MeterTrackPrimitive {
    export type State = BaseMeter.Track.State;
    export type Props = VaporUIComponentProps<typeof BaseMeter.Track, State>;
}

export namespace MeterIndicatorPrimitive {
    export type State = BaseMeter.Indicator.State;
    export type Props = VaporUIComponentProps<typeof BaseMeter.Indicator, State>;
}

export interface MeterTrackProps extends Omit<MeterTrackPrimitive.Props, 'children'> {
    /**
     * Replaces the default `Meter.IndicatorPrimitive`. Use to change the filled portion of the track.
     */
    indicatorElement?: ReactElement<MeterIndicatorPrimitive.Props>;
}

export namespace MeterTrack {
    export type State = MeterTrackPrimitive.State;
    export type Props = MeterTrackProps;
}

export namespace MeterValue {
    export type State = BaseMeter.Value.State;
    export interface Props extends VaporUIComponentProps<typeof BaseMeter.Value, State> {
        /**
         * Content shown inside the value. As a function, receives the formatted value and the raw number and returns what to display. Shows the formatted value when omitted.
         */
        children?: BaseMeter.Value.Props['children'];
    }
}

export namespace MeterDescription {
    export type State = {};
    export type Props = VaporUIComponentProps<'span', State>;
}
