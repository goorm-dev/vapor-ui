import { SideNavigation } from '@vapor-ui/core';

export default function SideNavigationCurrent() {
    return (
        <SideNavigation.Root aria-label="Current page" className="w-72">
            <SideNavigation.List>
                <SideNavigation.Item>
                    <SideNavigation.Link href="#" current>
                        <SideNavigation.Label>Overview</SideNavigation.Label>
                    </SideNavigation.Link>
                </SideNavigation.Item>
                <SideNavigation.Group defaultOpen>
                    <SideNavigation.Trigger>
                        <SideNavigation.Label>Usage</SideNavigation.Label>
                    </SideNavigation.Trigger>
                    <SideNavigation.Panel>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="#">
                                <SideNavigation.Label>Daily</SideNavigation.Label>
                            </SideNavigation.SubLink>
                        </SideNavigation.Item>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="#">
                                <SideNavigation.Label>Monthly</SideNavigation.Label>
                            </SideNavigation.SubLink>
                        </SideNavigation.Item>
                    </SideNavigation.Panel>
                </SideNavigation.Group>
            </SideNavigation.List>
        </SideNavigation.Root>
    );
}
