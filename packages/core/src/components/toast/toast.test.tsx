import type { ReactElement, ReactNode } from 'react';
import { createContext, useContext, useEffect, useRef } from 'react';

import { cleanup, render } from '@testing-library/react';

import { describeConformance } from '~/test-utils/describe-conformance';

import { Toast } from '.';

type ToastObject = Toast.RootPrimitive.ToastObject;

const ToastObjectContext = createContext<ToastObject | null>(null);

const ToastScope = ({ children }: { children: ReactNode }) => {
    const { toasts, add } = Toast.useToastManager();
    const added = useRef(false);

    useEffect(() => {
        if (added.current) return;
        added.current = true;

        add({
            title: 'Title',
            description: 'Description',
            timeout: 0,
            colorPalette: 'success',
            actionProps: { children: 'Undo' },
        });
    }, [add]);

    const [toast] = toasts;

    return toast ? (
        <ToastObjectContext.Provider value={toast}>{children}</ToastObjectContext.Provider>
    ) : null;
};

const ToastRootFixture = ({ children, ...props }: Omit<Toast.RootPrimitive.Props, 'toast'>) => {
    const toast = useContext(ToastObjectContext);
    if (!toast) throw new Error('ToastRootFixture must be rendered inside ToastScope');

    return (
        <Toast.RootPrimitive {...props} toast={toast}>
            {children ?? (
                <Toast.ContentPrimitive>
                    <Toast.TitlePrimitive />
                    <Toast.DescriptionPrimitive />
                </Toast.ContentPrimitive>
            )}
        </Toast.RootPrimitive>
    );
};

const renderInProvider = (node: ReactElement) =>
    render(<Toast.ProviderPrimitive timeout={0}>{node}</Toast.ProviderPrimitive>);

const renderInViewport = (node: ReactElement) =>
    renderInProvider(<Toast.PortalPrimitive>{node}</Toast.PortalPrimitive>);

const renderInScope = (node: ReactElement) =>
    renderInViewport(
        <Toast.ViewportPrimitive>
            <ToastScope>{node}</ToastScope>
        </Toast.ViewportPrimitive>,
    );

const renderInContent = (node: ReactElement) =>
    renderInScope(
        <ToastRootFixture>
            <Toast.ContentPrimitive>
                <Toast.TitlePrimitive />
                {node}
            </Toast.ContentPrimitive>
        </ToastRootFixture>,
    );

describe('Toast', () => {
    afterEach(cleanup);

    // Toast.Provider and Toast.ProviderPrimitive are context providers without a DOM element of
    // their own, so they are left out.

    describeConformance(
        <Toast.PortalPrimitive>
            <Toast.ViewportPrimitive />
        </Toast.PortalPrimitive>,
        () => ({ refInstanceof: HTMLDivElement, render: renderInProvider }),
    );

    describeConformance(<Toast.ViewportPrimitive />, () => ({
        refInstanceof: HTMLDivElement,
        render: renderInViewport,
    }));

    describeConformance(<ToastRootFixture />, () => ({
        refInstanceof: HTMLDivElement,
        render: (node) =>
            renderInViewport(
                <Toast.ViewportPrimitive>
                    <ToastScope>{node}</ToastScope>
                </Toast.ViewportPrimitive>,
            ),
    }));

    describeConformance(
        <Toast.ContentPrimitive>
            <Toast.TitlePrimitive />
            <Toast.DescriptionPrimitive />
        </Toast.ContentPrimitive>,
        () => ({
            refInstanceof: HTMLDivElement,
            render: (node) => renderInScope(<ToastRootFixture>{node}</ToastRootFixture>),
        }),
    );

    describeConformance(<Toast.TitlePrimitive />, () => ({
        refInstanceof: HTMLHeadingElement,
        render: (node) =>
            renderInScope(
                <ToastRootFixture>
                    <Toast.ContentPrimitive>{node}</Toast.ContentPrimitive>
                </ToastRootFixture>,
            ),
    }));

    describeConformance(<Toast.DescriptionPrimitive />, () => ({
        refInstanceof: HTMLParagraphElement,
        render: (node) =>
            renderInScope(
                <ToastRootFixture>
                    <Toast.ContentPrimitive>
                        <Toast.TitlePrimitive />
                        {node}
                    </Toast.ContentPrimitive>
                </ToastRootFixture>,
            ),
    }));

    describeConformance(<Toast.IconPrimitive />, () => ({
        refInstanceof: SVGSVGElement,
        render: renderInContent,
    }));

    describeConformance(<Toast.ActionPrimitive />, () => ({
        refInstanceof: HTMLButtonElement,
        render: renderInContent,
    }));

    describeConformance(<Toast.ClosePrimitive />, () => ({
        refInstanceof: HTMLButtonElement,
        render: renderInContent,
    }));
});
