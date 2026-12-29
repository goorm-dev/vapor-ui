import { Button, HStack, List, Text, VStack } from '@vapor-ui/core';

const files = [
    { name: 'report.pdf', size: '2.4 MB' },
    { name: 'summary.xlsx', size: '512 KB' },
];

export default function ListContent() {
    return (
        <List.Root $css={{ width: '360px' }}>
            {files.map((file) => (
                <List.Item key={file.name}>
                    <HStack $css={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <VStack>
                            <a href={`/files/${file.name}`}>
                                <Text typography="subtitle1">{file.name}</Text>
                            </a>
                            <Text typography="body3" foreground="hint-100">
                                {file.size}
                            </Text>
                        </VStack>
                        <Button size="sm" variant="outline" colorPalette="secondary">
                            Remove
                        </Button>
                    </HStack>
                </List.Item>
            ))}
        </List.Root>
    );
}
