import { Card, List, Text } from '@vapor-ui/core';

export default function ListCard() {
    return (
        <Card.Root $css={{ width: '320px' }}>
            <Card.Header>
                <Text typography="subtitle1">Recent activity</Text>
            </Card.Header>
            <List.Root>
                <List.Item>Pushed 3 commits to main</List.Item>
                <List.Item>Opened a pull request</List.Item>
                <List.Item>Commented on an issue</List.Item>
            </List.Root>
        </Card.Root>
    );
}
