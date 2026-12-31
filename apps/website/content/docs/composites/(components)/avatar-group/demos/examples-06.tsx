import { AvatarGroup } from '@vapor-ui/composites';
import { Avatar, Badge, HStack, Text, VStack } from '@vapor-ui/core';

const MEMBERS = [
    { key: '1', label: '김하늘', email: 'haneul@example.com', isMe: true },
    { key: '2', label: '이바다', email: 'bada@example.com' },
    { key: '3', label: '박구름', email: 'gureum@example.com' },
    { key: '4', label: '최나무', email: 'namu@example.com' },
    { key: '5', label: '정노을', email: 'noeul@example.com' },
    { key: '6', label: '한여름', email: 'yeoreum@example.com' },
];

export default function Demo() {
    return (
        <AvatarGroup aria-label="프로젝트 참여자" items={MEMBERS} popoverContent={<MemberList />} />
    );
}

const MemberList = () => (
    <VStack
        render={<ul />}
        role="list"
        $css={{ margin: '$000', padding: '$000', listStyle: 'none' }}
    >
        {MEMBERS.map(({ key, label, email, isMe }) => (
            <HStack
                key={key}
                render={<li />}
                $css={{
                    gap: '$100',
                    alignItems: 'center',
                    paddingBlock: '$100',
                    borderBottom: isMe ? '1px solid var(--vapor-color-border-normal)' : undefined,
                }}
            >
                <Avatar.Root alt={label} size="md" shape="circle" aria-hidden />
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
);
