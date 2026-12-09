import type { Meta, StoryObj } from '@storybook/react-vite';

import { List } from '.';
import { Card } from '../card';
import { VStack } from '../v-stack';

export default {
    title: 'List',
    component: List.Root,
    subcomponents: {
        Item: List.Item,
    },
} satisfies Meta<typeof List.Root>;

const items = ['Dashboard', 'Projects', 'Members', 'Settings'];

export const Default: StoryObj<typeof List.Root> = {
    render: (args) => (
        <List.Root {...args}>
            {items.map((item) => (
                <List.Item key={item}>{item}</List.Item>
            ))}
        </List.Root>
    ),
};

export const TestBed: StoryObj<typeof List.Root> = {
    render: () => (
        <VStack $css={{ gap: '$400', width: '320px' }}>
            <List.Root>
                {items.map((item) => (
                    <List.Item key={item}>{item}</List.Item>
                ))}
            </List.Root>

            <List.Root render={<ol />}>
                {items.map((item) => (
                    <List.Item key={item}>{item}</List.Item>
                ))}
            </List.Root>

            <Card.Root>
                <List.Root>
                    {items.map((item) => (
                        <List.Item key={item}>{item}</List.Item>
                    ))}
                </List.Root>
            </Card.Root>
        </VStack>
    ),
};
