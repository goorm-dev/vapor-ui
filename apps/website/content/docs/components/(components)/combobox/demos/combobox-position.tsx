import { Combobox, HStack, Text, VStack } from '@vapor-ui/core';

const languages = ['JavaScript', 'TypeScript', 'Python', 'Java', 'Rust', 'Go', 'Swift'];

const sides = ['top', 'right', 'bottom', 'left'] as const;
const aligns = ['start', 'center', 'end'] as const;

export default function ComboboxPosition() {
    return (
        <VStack $css={{ gap: '$300' }}>
            <VStack $css={{ gap: '$150' }}>
                <Text typography="body3" foreground="hint-100">
                    Side
                </Text>
                <HStack $css={{ gap: '$150' }}>
                    {sides.map((side) => (
                        <VStack key={side} $css={{ width: '180px' }}>
                            <Combobox.Root
                                items={languages}
                                side={side}
                                placeholder={side}
                                aria-label={`side ${side}`}
                            >
                                <Combobox.InputGroup />

                                <Combobox.Popup>
                                    {(language: string) => (
                                        <Combobox.Item key={language} value={language}>
                                            {language}
                                        </Combobox.Item>
                                    )}
                                </Combobox.Popup>
                            </Combobox.Root>
                        </VStack>
                    ))}
                </HStack>
            </VStack>

            <VStack $css={{ gap: '$150' }}>
                <Text typography="body3" foreground="hint-100">
                    Alignment
                </Text>
                <HStack $css={{ gap: '$150' }}>
                    {aligns.map((align) => (
                        <VStack key={align} $css={{ width: '180px' }}>
                            <Combobox.Root
                                items={languages}
                                align={align}
                                placeholder={align}
                                aria-label={`align ${align}`}
                            >
                                <Combobox.InputGroup />

                                <Combobox.Popup>
                                    {(language: string) => (
                                        <Combobox.Item key={language} value={language}>
                                            {language}
                                        </Combobox.Item>
                                    )}
                                </Combobox.Popup>
                            </Combobox.Root>
                        </VStack>
                    ))}
                </HStack>
            </VStack>
        </VStack>
    );
}
