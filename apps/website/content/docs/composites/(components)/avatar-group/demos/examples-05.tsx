'use client';

import { AvatarGroup } from '@vapor-ui/composites';

const MEMBERS = [
    { key: '1', label: 'Alice Kim' },
    { key: '2', label: 'Ben Lee' },
    { key: '3', label: 'Chloe Park' },
    { key: '4', label: 'Daniel Choi' },
    { key: '5', label: 'Emma Jung' },
    { key: '6', label: 'Finn Han' },
];

export default function Demo() {
    return (
        <AvatarGroup
            aria-label="Project members"
            items={MEMBERS}
            ariaLabels={{ overflow: (label) => `${label} more` }}
        />
    );
}
