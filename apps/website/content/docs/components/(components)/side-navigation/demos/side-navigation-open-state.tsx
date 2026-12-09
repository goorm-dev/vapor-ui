import { useState } from 'react';

import { Button, HStack, SideNavigation, Text, VStack } from '@vapor-ui/core';

export default function SideNavigationOpenState() {
    const [open, setOpen] = useState(true);

    return (
        <HStack $css={{ gap: '$400', alignItems: 'flex-start' }}>
            <VStack $css={{ gap: '$100' }}>
                <Text typography="body3" foreground="hint-100">
                    defaultOpen
                </Text>
                <SideNavigation.Root aria-label="Uncontrolled groups" className="w-72">
                    <SideNavigation.List>
                        <SideNavigation.Group defaultOpen>
                            <SideNavigation.Trigger>
                                <SideNavigation.Label>Reports</SideNavigation.Label>
                            </SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="#">
                                        <SideNavigation.Label>Weekly</SideNavigation.Label>
                                    </SideNavigation.SubLink>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                        <SideNavigation.Group>
                            <SideNavigation.Trigger>
                                <SideNavigation.Label>Billing</SideNavigation.Label>
                            </SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="#">
                                        <SideNavigation.Label>Invoices</SideNavigation.Label>
                                    </SideNavigation.SubLink>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                    </SideNavigation.List>
                </SideNavigation.Root>
            </VStack>

            <VStack $css={{ gap: '$100' }}>
                <Text typography="body3" foreground="hint-100">
                    open + onOpenChange
                </Text>
                <SideNavigation.Root aria-label="Controlled group" className="w-72">
                    <SideNavigation.List>
                        <SideNavigation.Group open={open} onOpenChange={setOpen}>
                            <SideNavigation.Trigger>
                                <SideNavigation.Label>Reports</SideNavigation.Label>
                            </SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="#">
                                        <SideNavigation.Label>Weekly</SideNavigation.Label>
                                    </SideNavigation.SubLink>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                    </SideNavigation.List>
                </SideNavigation.Root>
                <HStack $css={{ gap: '$100' }}>
                    <Button size="sm" onClick={() => setOpen(true)}>
                        Open
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
                        Close
                    </Button>
                </HStack>
            </VStack>
        </HStack>
    );
}
