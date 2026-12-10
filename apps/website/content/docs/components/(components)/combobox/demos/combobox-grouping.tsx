import { Combobox, VStack } from '@vapor-ui/core';

type Group = { value: string; items: string[] };

const groups: Group[] = [
    { value: '프론트엔드', items: ['React', 'Vue', 'Angular'] },
    { value: '백엔드', items: ['Node.js', 'Python', 'Java'] },
    { value: '데이터베이스', items: ['MySQL', 'PostgreSQL', 'MongoDB'] },
];

export default function ComboboxGrouping() {
    return (
        <VStack $css={{ width: '400px' }}>
            <Combobox.Root items={groups} placeholder="개발 도구 선택" aria-label="개발 도구">
                <Combobox.InputGroup />

                <Combobox.Popup>
                    {(group: Group) => (
                        <Combobox.Group key={group.value} items={group.items}>
                            <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                            {(item: string) => (
                                <Combobox.Item key={item} value={item}>
                                    {item}
                                </Combobox.Item>
                            )}
                        </Combobox.Group>
                    )}
                </Combobox.Popup>
            </Combobox.Root>
        </VStack>
    );
}
