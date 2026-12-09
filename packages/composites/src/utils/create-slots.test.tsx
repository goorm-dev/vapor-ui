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

const hostPropsLog: HostProps[] = [];
const RecordingHost = (props: HostProps) => {
    hostPropsLog.push(props);

    return null;
};

const slots = createSlots({ host: RecordingHost });

// A server component hands a client component its element props as lazy references.
const lazyElement = lazy(async () => ({ default: () => null })) as unknown as ReactNode;

beforeEach(() => {
    hostPropsLog.length = 0;
});

describe('createSlots', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
        ['true', true],
        ['false', false],
    ])('renders no host for %s', (_, value) => {
        render(<slots.host render={value} />);

        expect(hostPropsLog).toHaveLength(0);
    });

    it('hands an element to the host as its render prop', () => {
        const element = <a href="/docs">Docs</a>;

        render(<slots.host render={element} />);

        expect(hostPropsLog).toHaveLength(1);
        expect(hostPropsLog[0].render).toBe(element);
        expect(hostPropsLog[0]).not.toHaveProperty('children');
    });

    it('hands a lazy element to the host as its render prop', () => {
        render(<slots.host render={lazyElement} />);

        expect(hostPropsLog).toHaveLength(1);
        expect(hostPropsLog[0].render).toBe(lazyElement);
        expect(hostPropsLog[0]).not.toHaveProperty('children');
    });

    it.each([
        ['a string', 'Label'],
        ['a number', 42],
        ['zero', 0],
    ])('hands %s to the host as its children', (_, value) => {
        render(<slots.host render={value} />);

        expect(hostPropsLog).toHaveLength(1);
        expect(hostPropsLog[0].children).toBe(value);
        expect(hostPropsLog[0]).not.toHaveProperty('render');
    });

    it('hands a Fragment to the host as its children', () => {
        const fragment = createElement(Fragment, null, 'one', 'two');

        render(<slots.host render={fragment} />);

        expect(hostPropsLog).toHaveLength(1);
        expect(hostPropsLog[0].children).toBe(fragment);
        expect(hostPropsLog[0]).not.toHaveProperty('render');
    });

    it('forwards the other props to the host', () => {
        render(<slots.host render="Label" $css={{ gridArea: 'label' }} data-extra="yes" />);

        expect(hostPropsLog[0].$css).toEqual({ gridArea: 'label' });
        expect(hostPropsLog[0]['data-extra']).toBe('yes');
    });

    it('forwards the other props alongside an element', () => {
        const element = <span />;

        render(<slots.host render={element} $css={{ gridArea: 'label' }} />);

        expect(hostPropsLog[0].render).toBe(element);
        expect(hostPropsLog[0].$css).toEqual({ gridArea: 'label' });
    });
});
