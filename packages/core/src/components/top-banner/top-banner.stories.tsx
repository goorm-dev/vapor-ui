import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { InfoCircleOutlineIcon } from '@vapor-ui/icons';

import { TopBanner } from '.';
import { Button } from '../button';
import { HStack } from '../h-stack';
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
                <HStack $css={{ gap: '$100', alignItems: 'center' }}>
                    <HStack
                        $css={{
                            flex: 1,
                            gap: '$100',
                            justifyContent: 'center',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                        }}
                    >
                        <HStack $css={{ gap: '$100', alignItems: 'start' }}>
                            <TopBanner.Icon>
                                <InfoCircleOutlineIcon />
                            </TopBanner.Icon>
                            <span>Scheduled maintenance tonight from 2 to 4 AM.</span>
                        </HStack>
                        <Button colorPalette="secondary">Learn more</Button>
                    </HStack>
                    <TopBanner.Close onClick={() => setOpen(false)} />
                </HStack>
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
                    <HStack $css={{ gap: '$100', alignItems: 'center' }}>
                        <HStack
                            $css={{
                                flex: 1,
                                gap: '$100',
                                justifyContent: 'center',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                            }}
                        >
                            <HStack $css={{ gap: '$100', alignItems: 'start' }}>
                                <TopBanner.Icon>
                                    <InfoCircleOutlineIcon />
                                </TopBanner.Icon>
                                <span>Scheduled maintenance tonight.</span>
                            </HStack>
                            <Button colorPalette="secondary">Learn more</Button>
                        </HStack>
                        <TopBanner.Close />
                    </HStack>
                </TopBanner.Root>
            ))}

            <TopBanner.Root>Text only, without a close button.</TopBanner.Root>

            <div style={{ width: 375 }}>
                <TopBanner.Root>
                    <HStack $css={{ gap: '$100', alignItems: 'center' }}>
                        <HStack
                            $css={{
                                flex: 1,
                                gap: '$100',
                                justifyContent: 'center',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                            }}
                        >
                            <HStack $css={{ gap: '$100', alignItems: 'start' }}>
                                <TopBanner.Icon>
                                    <InfoCircleOutlineIcon />
                                </TopBanner.Icon>
                                <span>{LONG_LABEL}</span>
                            </HStack>
                            <Button colorPalette="secondary">Learn more</Button>
                        </HStack>
                        <TopBanner.Close />
                    </HStack>
                </TopBanner.Root>
            </div>
        </VStack>
    ),
};
