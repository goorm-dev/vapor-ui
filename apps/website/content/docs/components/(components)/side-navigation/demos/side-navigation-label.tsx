import { SideNavigation } from '@vapor-ui/core';
import { FolderOutlineIcon } from '@vapor-ui/icons';

export default function SideNavigationLabel() {
    return (
        <SideNavigation.Root aria-label="Long labels" className="w-56">
            <SideNavigation.List>
                <SideNavigation.Item>
                    <SideNavigation.Link href="#">
                        <FolderOutlineIcon size={20} />
                        <SideNavigation.Label>
                            Quarterly infrastructure cost report
                        </SideNavigation.Label>
                    </SideNavigation.Link>
                </SideNavigation.Item>
                <SideNavigation.Group defaultOpen>
                    <SideNavigation.Trigger>
                        <FolderOutlineIcon size={20} />
                        <SideNavigation.Label>Organization administration</SideNavigation.Label>
                    </SideNavigation.Trigger>
                    <SideNavigation.Panel>
                        <SideNavigation.Item>
                            <SideNavigation.SubLink href="#">
                                <SideNavigation.Label>
                                    Single sign-on and directory sync
                                </SideNavigation.Label>
                            </SideNavigation.SubLink>
                        </SideNavigation.Item>
                    </SideNavigation.Panel>
                </SideNavigation.Group>
            </SideNavigation.List>
        </SideNavigation.Root>
    );
}
