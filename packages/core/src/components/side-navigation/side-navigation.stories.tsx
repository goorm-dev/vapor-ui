import type { Meta, StoryObj } from '@storybook/react-vite';
import {
    ChartOutlineIcon,
    DashboardOutlineIcon,
    FolderOutlineIcon,
    MoreCommonOutlineIcon,
    SettingOutlineIcon,
} from '@vapor-ui/icons';

import { SideNavigation } from '.';
import { HStack } from '../h-stack';
import { IconButton } from '../icon-button';

export default {
    title: 'SideNavigation',
    component: SideNavigation.Root,
    argTypes: {
        disabled: { control: 'boolean' },
    },
} satisfies Meta<typeof SideNavigation.Root>;

type Story = StoryObj<typeof SideNavigation.Root>;

export const Default: Story = {
    render: (args) => (
        <SideNavigation.Root aria-label="Service" $css={{ width: '284px' }} {...args}>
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
    ),
};

const Column = ({ label, disabled }: { label: string; disabled?: boolean }) => (
    <SideNavigation.Root aria-label={label} disabled={disabled} $css={{ width: '240px' }}>
        <SideNavigation.List>
            <SideNavigation.Item>
                <SideNavigation.Link href="#">
                    <DashboardOutlineIcon size={20} />
                    <SideNavigation.Label>Link</SideNavigation.Label>
                </SideNavigation.Link>
            </SideNavigation.Item>
            <SideNavigation.Item>
                <SideNavigation.Link href="#" current>
                    <DashboardOutlineIcon size={20} />
                    <SideNavigation.Label>Current link</SideNavigation.Label>
                </SideNavigation.Link>
            </SideNavigation.Item>
            <SideNavigation.Item>
                <SideNavigation.Link href="#" current disabled>
                    <DashboardOutlineIcon size={20} />
                    <SideNavigation.Label>Disabled current link</SideNavigation.Label>
                </SideNavigation.Link>
            </SideNavigation.Item>
            <SideNavigation.Item>
                <SideNavigation.Link href="#">
                    <FolderOutlineIcon size={20} />
                    <SideNavigation.Label>A label too long to fit in one line</SideNavigation.Label>
                </SideNavigation.Link>
                <IconButton aria-label="Options" size="sm" variant="ghost" colorPalette="secondary">
                    <MoreCommonOutlineIcon />
                </IconButton>
            </SideNavigation.Item>
            <SideNavigation.Group defaultOpen>
                <SideNavigation.Trigger>
                    <ChartOutlineIcon size={20} />
                    <SideNavigation.Label>Open group</SideNavigation.Label>
                </SideNavigation.Trigger>
                <SideNavigation.Panel>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="#">
                            <SideNavigation.Label>Sub link</SideNavigation.Label>
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="#" current>
                            <SideNavigation.Label>Current sub link</SideNavigation.Label>
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="#" disabled>
                            <SideNavigation.Label>Disabled sub link</SideNavigation.Label>
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                </SideNavigation.Panel>
            </SideNavigation.Group>
            <SideNavigation.Group>
                <SideNavigation.Trigger>
                    <ChartOutlineIcon size={20} />
                    <SideNavigation.Label>Closed group</SideNavigation.Label>
                </SideNavigation.Trigger>
                <SideNavigation.Panel>
                    <SideNavigation.Item>
                        <SideNavigation.SubLink href="#">
                            <SideNavigation.Label>Hidden</SideNavigation.Label>
                        </SideNavigation.SubLink>
                    </SideNavigation.Item>
                </SideNavigation.Panel>
            </SideNavigation.Group>
            <SideNavigation.Group>
                <SideNavigation.Trigger disabled>
                    <ChartOutlineIcon size={20} />
                    <SideNavigation.Label>Disabled trigger</SideNavigation.Label>
                </SideNavigation.Trigger>
                <SideNavigation.Panel />
            </SideNavigation.Group>
        </SideNavigation.List>
    </SideNavigation.Root>
);

export const TestBed: Story = {
    render: () => (
        <HStack $css={{ gap: '$400', alignItems: 'flex-start' }}>
            <Column label="Enabled" />
            <Column label="Disabled" disabled />
        </HStack>
    ),
};
