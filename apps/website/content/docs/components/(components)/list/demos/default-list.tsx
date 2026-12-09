import { List } from '@vapor-ui/core';

export default function DefaultList() {
    return (
        <List.Root $css={{ width: '320px' }}>
            <List.Item>Dashboard</List.Item>
            <List.Item>Projects</List.Item>
            <List.Item>Members</List.Item>
            <List.Item>Settings</List.Item>
        </List.Root>
    );
}
