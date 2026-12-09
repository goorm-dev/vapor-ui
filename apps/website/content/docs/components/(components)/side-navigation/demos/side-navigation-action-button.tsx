import { IconButton, SideNavigation } from '@vapor-ui/core';
import { FolderOutlineIcon, MoreCommonOutlineIcon, PlusOutlineIcon } from '@vapor-ui/icons';

export default function SideNavigationActionButton() {
    return (
        <SideNavigation.Root aria-label="Projects" className="w-72">
            <SideNavigation.List>
                <SideNavigation.Item>
                    <SideNavigation.Link href="#">
                        <FolderOutlineIcon size={20} />
                        <SideNavigation.Label>Projects</SideNavigation.Label>
                    </SideNavigation.Link>
                    <IconButton
                        aria-label="Add project"
                        size="sm"
                        variant="ghost"
                        colorPalette="secondary"
                    >
                        <PlusOutlineIcon />
                    </IconButton>
                </SideNavigation.Item>

                {/* Shows the button while the row is hovered or anything in it has focus. */}
                <SideNavigation.Item className="group">
                    <SideNavigation.Link href="#" current>
                        <FolderOutlineIcon size={20} />
                        <SideNavigation.Label>Design system</SideNavigation.Label>
                    </SideNavigation.Link>
                    <IconButton
                        aria-label="Design system options"
                        size="sm"
                        variant="ghost"
                        colorPalette="secondary"
                        className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    >
                        <MoreCommonOutlineIcon />
                    </IconButton>
                </SideNavigation.Item>
            </SideNavigation.List>
        </SideNavigation.Root>
    );
}
