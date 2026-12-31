import type { ReactNode } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar, Badge, Box, HStack, Text, VStack } from '@vapor-ui/core';

import { AvatarGroup } from '.';

export default {
    title: 'Composites/AvatarGroup',
    component: AvatarGroup,
    argTypes: {
        size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl'] },
        max: { control: { type: 'number', min: 1, max: 5 } },
    },
} satisfies Meta<typeof AvatarGroup>;

type Story = StoryObj<typeof AvatarGroup>;

// Inline images keep the Test Bed baseline independent of the network.
const photo = (background: string, person: string) =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${background}"/><circle cx="32" cy="25" r="11" fill="${person}"/><path d="M12 64c0-13 9-21 20-21s20 8 20 21z" fill="${person}"/></svg>`,
    )}`;

const PEOPLE = [
    { key: '1', label: '김하늘', src: photo('#5b8def', '#fff') },
    { key: '2', label: '이바다', src: photo('#2f6f73', '#f3d9b1') },
    { key: '3', label: '박구름', src: photo('#8a4fbf', '#fff') },
    { key: '4', label: '최나무', src: photo('#3d7a3a', '#f3d9b1') },
    { key: '5', label: '정노을', src: photo('#c2552d', '#fff') },
];
const NO_PHOTO_PEOPLE = PEOPLE.map(({ key, label }) => ({ key, label }));

const createPeople = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
        key: String(index),
        label: `사용자 ${index + 1}`,
        src: PEOPLE[index % PEOPLE.length].src,
    }));

export const Default: Story = {
    args: { 'aria-label': '프로젝트 참여자', items: PEOPLE },
};

export const LongNames: Story = {
    args: {
        'aria-label': '프로젝트 참여자',
        max: 1,
        items: [
            ...PEOPLE.slice(0, 2),
            { key: 'long', label: '구름대학교 소프트웨어융합대학 컴퓨터공학과 홍길동 조교' },
            { key: 'unbroken', label: 'a'.repeat(61) },
        ],
    },
};

const MEMBERS: (AvatarGroup.Item & { email: string; isMe?: boolean })[] = [
    { ...PEOPLE[4], email: 'noeul@example.com', isMe: true },
    { ...PEOPLE[0], email: 'haneul@example.com' },
    { ...PEOPLE[1], email: 'bada@example.com' },
    { ...PEOPLE[2], email: 'gureum@example.com' },
    { ...PEOPLE[3], email: 'namu@example.com' },
    { key: '6', label: '한여름', email: 'yeoreum@example.com' },
];

export const CustomPopoverContent: Story = {
    args: {
        'aria-label': '프로젝트 참여자',
        items: MEMBERS.map(({ key, label, src }) => ({ key, label, src })),
        renderPopoverContent: () => (
            <VStack
                render={<ul />}
                role="list"
                $css={{ margin: '$000', padding: '$000', listStyle: 'none' }}
            >
                {MEMBERS.map(({ key, label, src, email, isMe }) => (
                    <HStack
                        key={key}
                        render={<li />}
                        $css={{
                            gap: '$100',
                            alignItems: 'center',
                            paddingBlock: '$100',
                            borderBottom: isMe
                                ? '1px solid var(--vapor-color-border-normal)'
                                : undefined,
                        }}
                    >
                        <Avatar.Root src={src} alt={label} size="md" shape="circle" aria-hidden />
                        <VStack $css={{ minWidth: '0' }}>
                            <HStack $css={{ gap: '$050', alignItems: 'center' }}>
                                <Text typography="subtitle1">{label}</Text>
                                {isMe && <Badge size="sm">나</Badge>}
                            </HStack>
                            <Text typography="body3" foreground="secondary">
                                {email}
                            </Text>
                        </VStack>
                    </HStack>
                ))}
            </VStack>
        ),
    },
};

const SIZES = ['sm', 'md', 'lg', 'xl'] as const;

const CASES = [
    { title: '사진 있음, 넘침 1명', items: PEOPLE },
    { title: '사진 없음, 넘침 1명', items: NO_PHOTO_PEOPLE },
    { title: '넘침 없음 (max 5)', items: PEOPLE, max: 5 },
    { title: '넘침 12명', items: createPeople(16) },
    { title: '넘침 120명', items: createPeople(124) },
];

const Theme = ({ theme, children }: { theme: 'light' | 'dark'; children: ReactNode }) => (
    <Box data-vapor-theme={theme} $css={{ padding: '$300', backgroundColor: '$bg-canvas-base' }}>
        <VStack $css={{ gap: '$300' }}>{children}</VStack>
    </Box>
);

export const TestBed: Story = {
    render: () => (
        <>
            {(['light', 'dark'] as const).map((theme) => (
                <Theme key={theme} theme={theme}>
                    {CASES.map(({ title, ...props }) => (
                        <VStack key={title} $css={{ gap: '$100', alignItems: 'flex-start' }}>
                            <Text typography="subtitle2">{title}</Text>
                            <HStack $css={{ gap: '$300', alignItems: 'center', flexWrap: 'wrap' }}>
                                {SIZES.map((size) => (
                                    <AvatarGroup
                                        key={size}
                                        {...props}
                                        size={size}
                                        aria-label={`참여자 ${size}`}
                                    />
                                ))}
                            </HStack>
                        </VStack>
                    ))}
                </Theme>
            ))}
        </>
    ),
};
