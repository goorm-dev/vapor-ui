import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoCircleOutlineIcon } from '@vapor-ui/icons';

import { TopBanner } from '.';
import { Button } from '../button';
import { VStack } from '../v-stack';

export default {
    title: 'TopBanner',
    component: TopBanner.Root,
    argTypes: {
        colorPalette: {
            control: 'inline-radio',
            options: ['primary', 'danger', 'contrast'],
        },
    },
} satisfies Meta<typeof TopBanner.Root>;

type Story = StoryObj<typeof TopBanner.Root>;

export const Default: Story = {
    render: (args) => {
        const [open, setOpen] = useState(true);

        if (!open) return <Button onClick={() => setOpen(true)}>Show banner</Button>;

        return (
            <TopBanner.Root {...args}>
                <TopBanner.Icon>
                    <InfoCircleOutlineIcon />
                </TopBanner.Icon>
                <TopBanner.Label>Scheduled maintenance tonight from 2 to 4 AM.</TopBanner.Label>
                <Button colorPalette="secondary">Learn more</Button>
                <TopBanner.Close onClick={() => setOpen(false)} />
            </TopBanner.Root>
        );
    },
};

const LONG_LABEL =
    'Scheduled maintenance tonight from 2 to 4 AM. Some features, including file uploads and project sharing, will be unavailable during this time.';

export const TestBed: Story = {
    render: () => (
        <VStack $css={{ gap: '$150' }}>
            {(['primary', 'danger', 'contrast'] as const).map((colorPalette) => (
                <TopBanner.Root key={colorPalette} colorPalette={colorPalette}>
                    <TopBanner.Icon>
                        <InfoCircleOutlineIcon />
                    </TopBanner.Icon>
                    <TopBanner.Label>Scheduled maintenance tonight.</TopBanner.Label>
                    <Button colorPalette="secondary">Learn more</Button>
                    <TopBanner.Close />
                </TopBanner.Root>
            ))}

            <TopBanner.Root>
                <TopBanner.Label>Label only, without a close button.</TopBanner.Label>
            </TopBanner.Root>

            <div style={{ width: 375 }}>
                <TopBanner.Root>
                    <TopBanner.Icon>
                        <InfoCircleOutlineIcon />
                    </TopBanner.Icon>
                    <TopBanner.Label>{LONG_LABEL}</TopBanner.Label>
                    <Button colorPalette="secondary">Learn more</Button>
                    <TopBanner.Close />
                </TopBanner.Root>
            </div>
        </VStack>
    ),
};
