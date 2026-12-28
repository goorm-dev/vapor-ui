import type { ReactElement } from 'react';
import { forwardRef } from 'react';

import type { ToastManager as BaseToastManager } from '@base-ui/react/toast';
import { Toast as BaseToast } from '@base-ui/react/toast';
import { CheckCircleIcon, CloseOutlineIcon, WarningIcon } from '@vapor-ui/icons';

import { useRenderElement } from '~/hooks/use-render-element';
import { createContext } from '~/libs/create-context';
import { cn } from '~/utils/cn';
import { createRender } from '~/utils/create-renderer';
import { resolveStyles } from '~/utils/resolve-styles';
import type { AnyProp, VaporUIComponentProps } from '~/utils/types';

import { Box } from '../box';
import { Button } from '../button';
import type { ButtonVariants } from '../button/button.css';
import { HStack } from '../h-stack';
import { IconButton } from '../icon-button';
import { VStack } from '../v-stack';
import * as styles from './toast.css';
import type { RootVariants } from './toast.css';

export const createToastManager = BaseToast.createToastManager as () => ToastManager;
export const useToastManager = BaseToast.useToastManager as () => UseToastManager;

/* -------------------------------------------------------------------------------------------------
 * ToastProvider
 * -----------------------------------------------------------------------------------------------*/

/**
 * Provides toast state to its children and shows each toast added through `useToastManager` or a `toastManager`, with an icon, title, description, action, and close button. Doesn't render its own HTML element.
 */
export const ToastProvider = ({ toastManager, ...props }: ToastProvider.Props) => {
    const { timeout = 4000, children, ...componentProps } = props;

    return (
        <ToastProviderPrimitive timeout={timeout} toastManager={toastManager} {...componentProps}>
            {children}
            <ToastList />
        </ToastProviderPrimitive>
    );
};

/* -------------------------------------------------------------------------------------------------
 * Toast.List
 * -----------------------------------------------------------------------------------------------*/

const ToastList = () => {
    const { toasts } = useToastManager();

    return (
        <ToastPortalPrimitive>
            <ToastViewportPrimitive>
                {toasts.map((toast) => (
                    <ToastRootPrimitive key={toast.id} toast={toast}>
                        <ToastContentPrimitive>
                            <HStack $css={{ gap: '$075' }}>
                                <Box $css={{ marginBlock: '3px' }}>
                                    <ToastIconPrimitive />
                                </Box>
                                <VStack>
                                    <ToastTitlePrimitive />
                                    <ToastDescriptionPrimitive />
                                </VStack>
                            </HStack>
                            <HStack $css={{ gap: '$100', alignItems: 'center' }}>
                                <ToastActionPrimitive />
                                <ToastClosePrimitive />
                            </HStack>
                        </ToastContentPrimitive>
                    </ToastRootPrimitive>
                ))}
            </ToastViewportPrimitive>
        </ToastPortalPrimitive>
    );
};

/* -------------------------------------------------------------------------------------------------
 * Toast.ProviderPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Provides toast state to its children without showing any toasts, so you can build your own toast list from the other primitives. Doesn't render its own HTML element.
 */
export const ToastProviderPrimitive = ({
    toastManager,
    ...props
}: ToastProviderPrimitive.Props) => {
    return (
        <BaseToast.Provider toastManager={toastManager as unknown as BaseToastManager} {...props} />
    );
};

/* -------------------------------------------------------------------------------------------------
 * Toast.PortalPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Portal container that renders the toast list outside the normal DOM hierarchy. Renders a `<div>` element.
 */
export const ToastPortalPrimitive = forwardRef<HTMLDivElement, ToastPortalPrimitive.Props>(
    (props, ref) => {
        const componentProps = resolveStyles(props);

        return <BaseToast.Portal ref={ref} {...componentProps} />;
    },
);
ToastPortalPrimitive.displayName = 'Toast.PortalPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.ViewportPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Fixed area of the screen where toasts stack. Renders a `<div>` element.
 */
export const ToastViewportPrimitive = forwardRef<HTMLDivElement, ToastViewportPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseToast.Viewport
                ref={ref}
                className={cn(styles.viewport, className)}
                {...componentProps}
            />
        );
    },
);
ToastViewportPrimitive.displayName = 'Toast.ViewportPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.RootPrimitive
 * -----------------------------------------------------------------------------------------------*/

const [ToastContextProvider, useToastContext] = createContext<ToastProps>({
    name: 'Toast',
    providerName: 'ToastProvider',
    hookName: 'useToastContext',
});

/**
 * A single toast, colored by the `colorPalette` of its toast object. Renders a `<div>` element.
 */
export const ToastRootPrimitive = forwardRef<HTMLDivElement, ToastRootPrimitive.Props>(
    (props, ref) => {
        const {
            toast,
            swipeDirection = ['up', 'right'],
            className,
            ...componentProps
        } = resolveStyles(props);

        const { colorPalette, icon, close, actionProps } = toast;

        return (
            <ToastContextProvider value={{ icon, close, colorPalette, actionProps }}>
                <BaseToast.Root
                    ref={ref}
                    toast={toast as BaseToast.Root.ToastObject}
                    swipeDirection={swipeDirection}
                    className={cn(styles.root({ colorPalette }), className)}
                    {...componentProps}
                />
            </ToastContextProvider>
        );
    },
);
ToastRootPrimitive.displayName = 'Toast.RootPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.ContentPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Container for the text and buttons of a toast. Renders a `<div>` element.
 */
export const ToastContentPrimitive = forwardRef<HTMLDivElement, ToastContentPrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseToast.Content
                ref={ref}
                className={cn(styles.content, className)}
                {...componentProps}
            />
        );
    },
);
ToastContentPrimitive.displayName = 'Toast.ContentPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.TitlePrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Heading that shows the `title` of the toast. Renders an `<h2>` element.
 */
export const ToastTitlePrimitive = forwardRef<HTMLHeadingElement, ToastTitlePrimitive.Props>(
    (props, ref) => {
        const { className, ...componentProps } = resolveStyles(props);

        return (
            <BaseToast.Title
                ref={ref}
                className={cn(styles.title, className)}
                {...componentProps}
            />
        );
    },
);
ToastTitlePrimitive.displayName = 'Toast.TitlePrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.DescriptionPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Paragraph that shows the `description` of the toast. Renders a `<p>` element.
 */
export const ToastDescriptionPrimitive = forwardRef<
    HTMLParagraphElement,
    ToastDescriptionPrimitive.Props
>((props, ref) => {
    const { className, ...componentProps } = resolveStyles(props);

    return (
        <BaseToast.Description
            ref={ref}
            className={cn(styles.description, className)}
            {...componentProps}
        />
    );
});
ToastDescriptionPrimitive.displayName = 'Toast.DescriptionPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.IconPrimitive
 * -----------------------------------------------------------------------------------------------*/

type IconMapper = { [key: string]: ReactElement };
const TOAST_ICONS: IconMapper = {
    success: <CheckCircleIcon color="white" size="16" />,
    danger: <WarningIcon color="white" size="16" />,
};

/**
 * Icon of the toast. Shows the `icon` of the toast object, or a default icon for the `success` and `danger` color palettes. Renders an `<svg>` element.
 */
export const ToastIconPrimitive = forwardRef<SVGSVGElement, ToastIconPrimitive.Props>(
    (props, ref) => {
        const { render: renderProp, ...componentProps } = resolveStyles(props);
        const { icon, colorPalette } = useToastContext();

        return useRenderElement({
            ref,
            render: renderProp ?? icon ?? TOAST_ICONS[colorPalette || ''],
            props: { ...componentProps },
        });
    },
);
ToastIconPrimitive.displayName = 'Toast.IconPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.ActionPrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Button that runs the action of the toast, styled by the `actionProps` of the toast object. Renders a `<button>` element.
 */
export const ToastActionPrimitive = forwardRef<HTMLButtonElement, ToastActionPrimitive.Props>(
    (props, ref) => {
        const componentProps = resolveStyles(props);
        const { actionProps } = useToastContext();

        const { colorPalette = 'secondary', size, variant } = actionProps ?? {};

        return (
            <BaseToast.Action
                ref={ref}
                render={<Button colorPalette={colorPalette} size={size} variant={variant} />}
                {...componentProps}
            />
        );
    },
);
ToastActionPrimitive.displayName = 'Toast.ActionPrimitive';

/* -------------------------------------------------------------------------------------------------
 * Toast.ClosePrimitive
 * -----------------------------------------------------------------------------------------------*/

/**
 * Icon button that closes the toast. Hidden when the `close` option of the toast object is `false`. Renders a `<button>` element.
 */
export const ToastClosePrimitive = forwardRef<HTMLButtonElement, ToastClosePrimitive.Props>(
    (props, ref) => {
        const {
            render: renderProp,
            children: childrenProp,
            ...componentProps
        } = resolveStyles(props);
        const { close = true } = useToastContext();

        const childrenRender = createRender(childrenProp, <CloseOutlineIcon />);
        const children = useRenderElement({
            render: childrenRender,
        });

        if (!close) return null;

        const render = renderProp ?? (
            <IconButton
                aria-label="Close Toast"
                $css={{ color: '$basic-white' }}
                colorPalette="secondary"
                variant="ghost"
            />
        );

        return (
            <BaseToast.Close ref={ref} render={render} {...componentProps}>
                {children}
            </BaseToast.Close>
        );
    },
);
ToastClosePrimitive.displayName = 'Toast.ClosePrimitive';

/* -----------------------------------------------------------------------------------------------*/

export interface UseToastManager {
    toasts: ToastObjectType<AnyProp>[];
    add: <Data extends object>(options: ToastManagerAddOptions<Data>) => string;
    update: <Data extends object>(id: string, options: ToastManagerUpdateOptions<Data>) => void;
    close: (id: string) => void;
    promise: <Value, Data extends object>(
        promise: Promise<Value>,
        options: ToastManagerPromiseOptions<Value, Data>,
    ) => Promise<Value>;
}

type ToastVariants = RootVariants;
type ActionProps = BaseToastObject<AnyProp>['actionProps'] & ButtonVariants;
type ToastOptions = { icon?: ReactElement<unknown>; close?: boolean; actionProps?: ActionProps };

type ToastProps = ToastVariants & ToastOptions;

type BaseToastObject<Data extends object> = BaseToast.Root.ToastObject<Data>;
type ToastObject<Data extends object> = Omit<BaseToastObject<Data>, 'type' | 'actionProps'>;

type ToastObjectType<Data extends object> = ToastObject<Data> & ToastProps;

type BasePromiseOptions = Omit<BaseToastManager['promise'], 'loading' | 'success' | 'error'>;

/* -----------------------------------------------------------------------------------------------*/

export interface ToastManagerAddOptions<Data extends object> extends Omit<
    ToastObjectType<Data>,
    'id' | 'animation' | 'height' | 'ref' | 'limited'
> {
    id?: string;
}

export interface ToastManagerUpdateOptions<Data extends object> extends Partial<
    Omit<
        ToastObjectType<Data>,
        'id' | 'ref' | 'height' | 'transitionStatus' | 'limited' | 'updateKey'
    >
> {}

export interface ToastManagerPromiseOptions<Value, Data extends object> extends BasePromiseOptions {
    loading: string | ToastManagerUpdateOptions<Data>;
    success:
        | string
        | ToastManagerUpdateOptions<Data>
        | ((result: Value) => string | ToastManagerUpdateOptions<Data>);
    error:
        | string
        | ToastManagerUpdateOptions<Data>
        | ((error: AnyProp) => string | ToastManagerUpdateOptions<Data>);
}

export interface ToastManager extends BaseToastManager {
    ' subscribe': (
        listener: (data: {
            action: 'add' | 'close' | 'update' | 'promise';
            options: unknown;
        }) => void,
    ) => () => void;
    add: <Data extends object>(options: ToastManagerAddOptions<Data>) => string;
    update: <Data extends object>(
        id: string,
        options:
            | ToastManagerUpdateOptions<Data>
            | ((prevToast: ToastObjectType<Data>) => ToastManagerUpdateOptions<Data>),
    ) => void;
    close: (id?: string) => void;
    promise: <Value, Data extends object>(
        promise: Promise<Value>,
        options: ToastManagerPromiseOptions<Value, Data>,
    ) => Promise<Value>;
}

/* -----------------------------------------------------------------------------------------------*/

export namespace useToastManager {
    export type ReturnValue = UseToastManager;
    export type AddOptions<Data extends object> = ToastManagerAddOptions<Data>;
    export type UpdateOptions<Data extends object> = ToastManagerUpdateOptions<Data>;
    export type PromiseOptions<Value, Data extends object> = ToastManagerPromiseOptions<
        Value,
        Data
    >;
}

export interface ToastProviderPrimitiveProps extends BaseToast.Provider.Props {
    /**
     * Toast manager created with `createToastManager`, for adding toasts from outside React components.
     */
    toastManager?: ToastManager;
    /**
     * Part of the app that can show toasts, typically the whole app.
     */
    children?: BaseToast.Provider.Props['children'];
}

export namespace ToastProviderPrimitive {
    export type State = {};
    export type Props = ToastProviderPrimitiveProps;
}

export namespace ToastProvider {
    export type State = ToastProviderPrimitive.State;
    export type Props = ToastProviderPrimitive.Props;
}

export namespace ToastPortalPrimitive {
    export type State = BaseToast.Portal.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Portal, State>;
}

export namespace ToastViewportPrimitive {
    export type State = BaseToast.Viewport.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Viewport, State>;
}

export interface ToastRootPrimitiveProps extends Omit<
    VaporUIComponentProps<typeof BaseToast.Root, ToastRootPrimitive.State>,
    'toast'
> {
    /**
     * Toast to show, usually one item of `useToastManager().toasts`. Its `colorPalette`, `icon`, `close`, and `actionProps` set the color, icon, close button, and action button of the toast.
     */
    toast: ToastObjectType<AnyProp>;
}

export namespace ToastRootPrimitive {
    export type State = BaseToast.Root.State;
    export type Props = ToastRootPrimitiveProps;

    export type ToastObject<Data extends object = AnyProp> = ToastObjectType<Data>;
}

export namespace ToastContentPrimitive {
    export type State = BaseToast.Content.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Content, State>;
}

export namespace ToastTitlePrimitive {
    export type State = BaseToast.Title.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Title, State>;
}

export namespace ToastDescriptionPrimitive {
    export type State = BaseToast.Description.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Description, State>;
}

export namespace ToastIconPrimitive {
    export type State = {};
    export type Props = VaporUIComponentProps<'span', State>;
}

export namespace ToastActionPrimitive {
    export type State = BaseToast.Action.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Action, State>;
}

export namespace ToastClosePrimitive {
    export type State = BaseToast.Close.State;
    export type Props = VaporUIComponentProps<typeof BaseToast.Close, State>;
}
