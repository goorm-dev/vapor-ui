import { AvatarGroup } from '@vapor-ui/composites';
import { HStack, Text } from '@vapor-ui/core';

const MEMBERS = [
    { key: '1', label: '김하늘' },
    { key: '2', label: '이바다' },
    { key: '3', label: '박구름' },
    { key: '4', label: '최나무' },
    { key: '5', label: '정노을' },
    { key: '6', label: '한여름' },
    { key: '7', label: '윤가을' },
];

export default function Demo() {
    return (
        <HStack $css={{ gap: '$100', alignItems: 'center' }}>
            <AvatarGroup aria-label="프로젝트 참여자" items={MEMBERS} />
            <Text typography="body2">총 {MEMBERS.length}명</Text>
        </HStack>
    );
}
