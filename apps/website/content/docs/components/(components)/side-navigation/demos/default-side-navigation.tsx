import { SideNavigation } from '@vapor-ui/core';
import { ChartOutlineIcon, DashboardOutlineIcon, SettingOutlineIcon } from '@vapor-ui/icons';

export default function DefaultSideNavigation() {
    return (
        <SideNavigation.Root aria-label="Service" className="w-72">
            <SideNavigation.List>
                <SideNavigation.Item>
                    <SideNavigation.Link href="#">
                        <DashboardOutlineIcon size={20} />
                        <SideNavigation.Label>Dashboard</SideNavigation.Label>
                    </SideNavigation.Link>
                </SideNavigation.Item>

                <SideNavigation.Group defaultOpen>
                    <SideNavigation.Trigger>
                        <ChartOutlineIcon size={20} />
                        <SideNavigation.Label>Reports</SideNavigation.Label>
                    </SideNavigation.Trigger>
                    <SideNavigation.Panel>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="#" current>
                                <SideNavigation.Label>Weekly</SideNavigation.Label>
                            </SideNavigation.SubLink>
                        </SideNavigation.Item>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="#">
                                <SideNavigation.Label>Monthly</SideNavigation.Label>
                            </SideNavigation.SubLink>
                        </SideNavigation.Item>
                    </SideNavigation.Panel>
                </SideNavigation.Group>

                <SideNavigation.Item>
                    <SideNavigation.Link href="#">
                        <SettingOutlineIcon size={20} />
                        <SideNavigation.Label>Settings</SideNavigation.Label>
                    </SideNavigation.Link>
                </SideNavigation.Item>
            </SideNavigation.List>
        </SideNavigation.Root>
    );
}
