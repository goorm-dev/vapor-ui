import { HStack, SideNavigation, Text, VStack } from '@vapor-ui/core';

export default function SideNavigationDisabled() {
    return (
        <HStack $css={{ gap: '$400', alignItems: 'flex-start' }}>
            <VStack $css={{ gap: '$100' }}>
                <Text typography="body3" foreground="hint-100">
                    Root disabled
                </Text>
                <SideNavigation.Root aria-label="Disabled navigation" disabled className="w-72">
                    <SideNavigation.List>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="#">
                                <SideNavigation.Label>Overview</SideNavigation.Label>
                            </SideNavigation.Link>
                        </SideNavigation.Item>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="#" disabled={false}>
                                <SideNavigation.Label>Help (disabled=false)</SideNavigation.Label>
                            </SideNavigation.Link>
                        </SideNavigation.Item>
                    </SideNavigation.List>
                </SideNavigation.Root>
            </VStack>

            <VStack $css={{ gap: '$100' }}>
                <Text typography="body3" foreground="hint-100">
                    Part disabled
                </Text>
                <SideNavigation.Root aria-label="Navigation with a disabled link" className="w-72">
                    <SideNavigation.List>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="#">
                                <SideNavigation.Label>Overview</SideNavigation.Label>
                            </SideNavigation.Link>
                        </SideNavigation.Item>
                        <SideNavigation.Group>
                            <SideNavigation.Trigger disabled>
                                <SideNavigation.Label>Usage</SideNavigation.Label>
                            </SideNavigation.Trigger>
                            <SideNavigation.Panel>
                                <SideNavigation.Item>
                                    <SideNavigation.SubLink href="#">
                                        <SideNavigation.Label>Daily</SideNavigation.Label>
                                    </SideNavigation.SubLink>
                                </SideNavigation.Item>
                            </SideNavigation.Panel>
                        </SideNavigation.Group>
                        <SideNavigation.Item>
                            <SideNavigation.Link href="#" current disabled>
                                <SideNavigation.Label>Billing</SideNavigation.Label>
                            </SideNavigation.Link>
                        </SideNavigation.Item>
                    </SideNavigation.List>
                </SideNavigation.Root>
            </VStack>
        </HStack>
    );
}
