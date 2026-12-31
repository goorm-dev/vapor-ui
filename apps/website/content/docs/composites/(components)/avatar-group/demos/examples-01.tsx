import { AvatarGroup } from '@vapor-ui/composites';

const MEMBERS = [
    { key: '1', label: '김하늘', src: '/composites/avatar-group/images/person.svg' },
    { key: '2', label: '이바다' },
    { key: '3', label: '박구름' },
    { key: '4', label: '최나무' },
    { key: '5', label: '정노을' },
    { key: '6', label: '한여름' },
    { key: '7', label: '윤가을' },
];

export default function Demo() {
    return <AvatarGroup aria-label="프로젝트 참여자" items={MEMBERS} />;
}
