'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Button, HStack, TopBanner } from '@vapor-ui/core';
import { InfoCircleOutlineIcon } from '@vapor-ui/icons';

export default function DefaultTopBanner() {
    const [open, setOpen] = useState(true);
    const showButtonRef = useRef<HTMLElement>(null);

    const close = () => {
        flushSync(() => setOpen(false));
        showButtonRef.current?.focus();
    };

    if (!open) {
        return (
            <Button
                ref={showButtonRef}
                colorPalette="secondary"
                variant="outline"
                onClick={() => setOpen(true)}
            >
                Show banner
            </Button>
        );
    }

    return (
        <TopBanner.Root render={<section aria-label="Site notice" />}>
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
                    <HStack $css={{ gap: '$075', alignItems: 'start' }}>
                        <TopBanner.Icon>
                            <InfoCircleOutlineIcon />
                        </TopBanner.Icon>
                        <span>Scheduled maintenance tonight from 2 to 4 AM.</span>
                    </HStack>
                    <Button colorPalette="secondary">View maintenance schedule</Button>
                </HStack>
                <TopBanner.Close onClick={close} />
            </HStack>
        </TopBanner.Root>
    );
}
