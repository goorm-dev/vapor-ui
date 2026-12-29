import { List } from '@vapor-ui/core';

export default function ListOrdered() {
    return (
        <List.Root render={<ol />} $css={{ width: '320px' }}>
            <List.Item>Create a project</List.Item>
            <List.Item>Invite members</List.Item>
            <List.Item>Deploy the first version</List.Item>
        </List.Root>
    );
}
