import type { ReactNode } from 'react';
import { Fragment, createElement, lazy } from 'react';

import { render } from '@testing-library/react';

import { createSlots } from './create-slots';

interface HostProps {
    render?: ReactNode;
    children?: ReactNode;
    $css?: Record<string, string>;
    'data-extra'?: string;
}

// Records what the slot hands to its host, which is all a slot produces.
const received: HostProps[] = [];
const Host = (props: HostProps) => {
    received.push(props);

    return null;
};

const slots = createSlots({ host: Host });

// A server component hands a client component its element props as lazy references.
const lazyElement = lazy(async () => ({ default: () => null })) as unknown as ReactNode;

beforeEach(() => {
    received.length = 0;
});

describe('createSlots', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
        ['true', true],
        ['false', false],
    ])('renders no host for %s', (_, value) => {
        render(<slots.host render={value} />);

        expect(received).toHaveLength(0);
    });

    it('hands an element to the host as its render prop', () => {
        const element = <a href="/docs">Docs</a>;

        render(<slots.host render={element} />);

        expect(received).toHaveLength(1);
        expect(received[0].render).toBe(element);
        expect(received[0]).not.toHaveProperty('children');
    });

    it('hands a lazy element to the host as its render prop', () => {
        render(<slots.host render={lazyElement} />);

        expect(received).toHaveLength(1);
        expect(received[0].render).toBe(lazyElement);
        expect(received[0]).not.toHaveProperty('children');
    });

    it.each([
        ['a string', 'Label'],
        ['a number', 42],
        ['zero', 0],
    ])('hands %s to the host as its children', (_, value) => {
        render(<slots.host render={value} />);

        expect(received).toHaveLength(1);
        expect(received[0].children).toBe(value);
        expect(received[0]).not.toHaveProperty('render');
    });

    it('hands a Fragment to the host as its children', () => {
        const fragment = createElement(Fragment, null, 'one', 'two');

        render(<slots.host render={fragment} />);

        expect(received).toHaveLength(1);
        expect(received[0].children).toBe(fragment);
        expect(received[0]).not.toHaveProperty('render');
    });

    it('forwards the other props to the host', () => {
        render(<slots.host render="Label" $css={{ gridArea: 'label' }} data-extra="yes" />);

        expect(received[0].$css).toEqual({ gridArea: 'label' });
        expect(received[0]['data-extra']).toBe('yes');
    });

    it('forwards the other props alongside an element', () => {
        const element = <span />;

        render(<slots.host render={element} $css={{ gridArea: 'label' }} />);

        expect(received[0].render).toBe(element);
        expect(received[0].$css).toEqual({ gridArea: 'label' });
    });
});
