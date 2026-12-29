import type { ReactNode } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { HStack, Text, VStack } from '@vapor-ui/core';

import { AvatarGroup } from '.';

export default {
    title: 'Composites/AvatarGroup',
    component: AvatarGroup.Root,
    argTypes: {
        size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl'] },
        shape: { control: 'inline-radio', options: ['circle', 'square'] },
        max: { control: 'number' },
    },
} as Meta<typeof AvatarGroup.Root>;

type Story = StoryObj<typeof AvatarGroup.Root>;

// Inline images keep the Test Bed baseline independent of the network.
const photo = (background: string, person: string) =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${background}"/><circle cx="32" cy="25" r="11" fill="${person}"/><path d="M12 64c0-13 9-21 20-21s20 8 20 21z" fill="${person}"/></svg>`,
    )}`;

const PEOPLE = [
    { alt: '김하늘', src: photo('#5b8def', '#fff') },
    { alt: '이바다', src: photo('#2f6f73', '#f3d9b1') },
    { alt: '박구름', src: photo('#8a4fbf', '#fff') },
    { alt: '최나무', src: photo('#3d7a3a', '#f3d9b1') },
    { alt: '정노을', src: photo('#c2552d', '#fff') },
];
const DARK_PEOPLE = PEOPLE.map(({ alt }) => ({ alt, src: photo('#2b2f38', '#4a505c') }));
const NO_PHOTO_PEOPLE = PEOPLE.map(({ alt }) => ({ alt }));
const MANY_PEOPLE = Array.from({ length: 15 }, (_, index) => ({
    ...PEOPLE[index % PEOPLE.length],
    alt: `사용자 ${index + 1}`,
}));

const renderItems = (people: AvatarGroup.Item.Props[]) =>
    people.map((person) => <AvatarGroup.Item key={person.alt} {...person} />);

export const Default: Story = {
    args: { 'aria-label': '프로젝트 참여자', max: 3 },
    render: (args) => <AvatarGroup.Root {...args}>{renderItems(PEOPLE)}</AvatarGroup.Root>,
};

const SIZES = ['sm', 'md', 'lg', 'xl'] as const;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
    <VStack $css={{ gap: '$100', alignItems: 'flex-start' }}>
        <Text typography="subtitle2">{title}</Text>
        <HStack $css={{ gap: '$300', alignItems: 'center', flexWrap: 'wrap' }}>{children}</HStack>
    </VStack>
);

export const TestBed: Story = {
    render: () => (
        <VStack $css={{ gap: '$300' }}>
            <Section title="사진 있음">
                {SIZES.map((size) => (
                    <AvatarGroup.Root key={size} size={size} aria-label={`참여자 ${size}`}>
                        {renderItems(PEOPLE)}
                    </AvatarGroup.Root>
                ))}
            </Section>
            <Section title="사진 없음">
                {SIZES.map((size) => (
                    <AvatarGroup.Root key={size} size={size} aria-label={`참여자 ${size}`}>
                        {renderItems(NO_PHOTO_PEOPLE)}
                    </AvatarGroup.Root>
                ))}
            </Section>
            <Section title="사각">
                {SIZES.map((size) => (
                    <AvatarGroup.Root
                        key={size}
                        size={size}
                        shape="square"
                        aria-label={`조직 ${size}`}
                    >
                        {renderItems(PEOPLE)}
                    </AvatarGroup.Root>
                ))}
            </Section>
            <Section title="max 3, 5명">
                {SIZES.map((size) => (
                    <AvatarGroup.Root key={size} size={size} max={3} aria-label={`참여자 ${size}`}>
                        {renderItems(PEOPLE)}
                    </AvatarGroup.Root>
                ))}
            </Section>
            <Section title="max 3, 15명">
                {SIZES.map((size) => (
                    <AvatarGroup.Root key={size} size={size} max={3} aria-label={`참여자 ${size}`}>
                        {renderItems(MANY_PEOPLE)}
                    </AvatarGroup.Root>
                ))}
            </Section>
            <Section title="사각, max 3">
                {SIZES.map((size) => (
                    <AvatarGroup.Root
                        key={size}
                        size={size}
                        shape="square"
                        max={3}
                        aria-label={`조직 ${size}`}
                    >
                        {renderItems(PEOPLE)}
                    </AvatarGroup.Root>
                ))}
            </Section>
            <Section title="어두운 사진">
                <AvatarGroup.Root size="xl" aria-label="참여자">
                    {renderItems(DARK_PEOPLE)}
                </AvatarGroup.Root>
            </Section>
            <VStack $css={{ padding: '$300', backgroundColor: '$basic-gray-200' }}>
                <Section title="회색 배경">
                    <AvatarGroup.Root size="xl" max={3} aria-label="참여자">
                        {renderItems(PEOPLE)}
                    </AvatarGroup.Root>
                </Section>
            </VStack>
        </VStack>
    ),
};
