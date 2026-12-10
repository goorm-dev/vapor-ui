'use client';

import { useState } from 'react';

import { Button, HStack, TopBanner } from '@vapor-ui/core';
import { InfoCircleOutlineIcon } from '@vapor-ui/icons';

export default function DefaultTopBanner() {
    const [open, setOpen] = useState(true);

    if (!open) {
        return (
            <Button colorPalette="secondary" variant="outline" onClick={() => setOpen(true)}>
                Show banner
            </Button>
        );
    }

    return (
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
                        <span>Scheduled maintenance tonight from 2 to 4 AM.</span>
                    </HStack>
                    <Button colorPalette="secondary">Learn more</Button>
                </HStack>
                <TopBanner.Close onClick={() => setOpen(false)} />
            </HStack>
        </TopBanner.Root>
    );
}
