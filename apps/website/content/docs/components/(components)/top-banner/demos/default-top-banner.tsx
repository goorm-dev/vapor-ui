'use client';

import { useState } from 'react';

import { Button, TopBanner } from '@vapor-ui/core';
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
            <TopBanner.Icon>
                <InfoCircleOutlineIcon />
            </TopBanner.Icon>
            <TopBanner.Label>Scheduled maintenance tonight from 2 to 4 AM.</TopBanner.Label>
            <Button colorPalette="secondary">Learn more</Button>
            <TopBanner.Close onClick={() => setOpen(false)} />
        </TopBanner.Root>
    );
}
