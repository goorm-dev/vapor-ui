import type { ReactNode } from 'react';
import { useId, useState } from 'react';

import type { Meta } from '@storybook/react-vite';
import { ChevronDownOutlineIcon, SearchOutlineIcon } from '@vapor-ui/icons';

import { Combobox } from '.';
import { Badge } from '../badge';
import { Box } from '../box';
import { Button } from '../button';
import { Collapsible } from '../collapsible';
import { Field } from '../field';
import { HStack } from '../h-stack';
import { Menu } from '../menu';
import { Select } from '../select';
import { Text } from '../text';
import { TextInput } from '../text-input';
import { VStack } from '../v-stack';

// Scratch story: checks whether the applicant picker design can be built from the current parts.
export default { title: 'Combobox Composition' } satisfies Meta;

interface Applicant {
    id: string;
    name: string;
    email: string;
}

const applicants: Applicant[] = [
    { id: '1', name: '김구르미', email: 'darkenne@gmail.com' },
    { id: '2', name: '김구르미', email: 'darkenne@gmail.com' },
    { id: '3', name: '김구르미', email: 'darkenne@gmail.com' },
    { id: '4', name: '이구름', email: 'cloud@goorm.io' },
];

export const ApplicantPicker = {
    render: () => {
        const [value, setValue] = useState<Applicant | null>(null);

        return (
            <Box $css={{ margin: '40px' }}>
                <Combobox.Root
                    items={applicants}
                    value={value}
                    onValueChange={setValue}
                    itemToStringLabel={(item) => item.name}
                    isItemEqualToValue={(a, b) => a.id === b.id}
                    placeholder="응시자 검색"
                    aria-label="응시자 검색"
                    defaultOpen
                >
                    <Combobox.TriggerPrimitive
                        aria-label="응시자"
                        $css={{ width: 'auto', color: '$fg-normal' }}
                        render={<Button variant="outline" colorPalette="secondary" />}
                    >
                        <>
                            {value ? `${value.name} (${value.email})` : '응시자 선택'}
                            <ChevronDownOutlineIcon />
                        </>
                    </Combobox.TriggerPrimitive>

                    <Combobox.PortalPrimitive>
                        <Combobox.PositionerPrimitive>
                            <Combobox.PopupPrimitive $css={{ width: '320px' }}>
                                <Text
                                    typography="subtitle2"
                                    foreground="hint"
                                    $css={{ padding: '$100' }}
                                >
                                    응시자
                                </Text>
                                <HStack
                                    $css={{
                                        gap: '$100',
                                        paddingInline: '$100',
                                        paddingBottom: '$100',
                                    }}
                                >
                                    <Combobox.InputGroupPrimitive>
                                        <SearchOutlineIcon />
                                        <Combobox.InputPrimitive />
                                    </Combobox.InputGroupPrimitive>
                                    <Menu.Root>
                                        <Menu.Trigger
                                            render={
                                                <Button
                                                    variant="outline"
                                                    colorPalette="secondary"
                                                />
                                            }
                                        >
                                            필터
                                            <ChevronDownOutlineIcon />
                                        </Menu.Trigger>
                                        <Menu.Popup>
                                            <Menu.RadioGroup defaultValue="all">
                                                <Menu.RadioItem value="all">전체</Menu.RadioItem>
                                                <Menu.RadioItem value="done">
                                                    응시 완료
                                                </Menu.RadioItem>
                                                <Menu.RadioItem value="todo">미응시</Menu.RadioItem>
                                            </Menu.RadioGroup>
                                        </Menu.Popup>
                                    </Menu.Root>
                                </HStack>
                                <Combobox.Empty>찾는 응시자가 없어요</Combobox.Empty>
                                <Combobox.ListPrimitive>
                                    {(item: Applicant) => (
                                        <Combobox.ItemPrimitive
                                            key={item.id}
                                            value={item}
                                            $css={{ height: 'auto' }}
                                        >
                                            <VStack>
                                                <Text typography="subtitle1">{item.name}</Text>
                                                <Text typography="body3" foreground="hint">
                                                    {item.email}
                                                </Text>
                                            </VStack>
                                            <Combobox.ItemIndicatorPrimitive />
                                        </Combobox.ItemPrimitive>
                                    )}
                                </Combobox.ListPrimitive>
                            </Combobox.PopupPrimitive>
                        </Combobox.PositionerPrimitive>
                    </Combobox.PortalPrimitive>
                </Combobox.Root>
            </Box>
        );
    },
};

interface Question {
    id: string;
    title: string;
    meta: string;
    suspicious: boolean;
}

const questions: Question[] = [
    {
        id: 'q1',
        title: '문제 제목 영역 입니다.',
        meta: '문제 1 · 문제 종류 영역입니다',
        suspicious: true,
    },
    {
        id: 'q2',
        title: '문제 제목 영역 입니다.',
        meta: '문제 2 · 문제 종류 영역입니다',
        suspicious: false,
    },
    {
        id: 'q3',
        title: '문제 제목 영역 입니다.문제 제목 영역 입니다.문제 제목 영역 입니다.',
        meta: '문제 3 · 문제 종류 영역입니다',
        suspicious: false,
    },
    {
        id: 'q4',
        title: '문제 제목 영역 입니다.',
        meta: '문제 4 · 문제 종류 영역입니다',
        suspicious: true,
    },
];

export const QuestionPickerWithFilterPanel = {
    render: () => {
        const [value, setValue] = useState<Question | null>(null);
        const [onlySuspicious, setOnlySuspicious] = useState(false);
        const items = onlySuspicious ? questions.filter((q) => q.suspicious) : questions;

        return (
            <Box $css={{ margin: '40px' }}>
                <Combobox.Root
                    items={items}
                    value={value}
                    onValueChange={setValue}
                    itemToStringLabel={(item) => item.title}
                    isItemEqualToValue={(a, b) => a.id === b.id}
                    placeholder="문제 검색"
                    aria-label="문제 검색"
                    defaultOpen
                >
                    <Combobox.TriggerPrimitive
                        aria-label="문제"
                        $css={{ width: 'auto', color: '$fg-normal' }}
                        render={<Button variant="outline" colorPalette="secondary" />}
                    >
                        <>
                            {value ? value.title : '문제 선택'}
                            <ChevronDownOutlineIcon />
                        </>
                    </Combobox.TriggerPrimitive>

                    <Combobox.PortalPrimitive>
                        <Combobox.PositionerPrimitive>
                            <Combobox.PopupPrimitive $css={{ width: '340px' }}>
                                <Text
                                    typography="subtitle2"
                                    foreground="hint"
                                    $css={{ padding: '$100' }}
                                >
                                    문제
                                </Text>
                                <VStack $css={{ gap: '$100', padding: '$100' }}>
                                    <Combobox.InputGroupPrimitive>
                                        <SearchOutlineIcon />
                                        <Combobox.InputPrimitive />
                                    </Combobox.InputGroupPrimitive>
                                    <Select.Root
                                        placeholder="의심 여부"
                                        aria-label="의심 여부"
                                        onValueChange={(v) => setOnlySuspicious(v === 'suspicious')}
                                    >
                                        <Select.Trigger />
                                        <Select.Popup>
                                            <Select.Item value="all">전체</Select.Item>
                                            <Select.Item value="suspicious">의심만</Select.Item>
                                        </Select.Popup>
                                    </Select.Root>
                                    <TextInput placeholder="백분율 입력" aria-label="백분율" />
                                </VStack>
                                <Combobox.Empty>찾는 문제가 없어요</Combobox.Empty>
                                <Combobox.ListPrimitive>
                                    {(item: Question) => (
                                        <Combobox.ItemPrimitive
                                            key={item.id}
                                            value={item}
                                            $css={{ height: 'auto' }}
                                        >
                                            <VStack $css={{ minWidth: 0, flex: 1 }}>
                                                <Text
                                                    typography="subtitle1"
                                                    $css={{
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap',
                                                    }}
                                                >
                                                    {item.title}
                                                </Text>
                                                <Text typography="body3" foreground="hint">
                                                    {item.meta}
                                                </Text>
                                            </VStack>
                                            {item.suspicious && (
                                                <Badge colorPalette="danger">의심</Badge>
                                            )}
                                            <Combobox.ItemIndicatorPrimitive />
                                        </Combobox.ItemPrimitive>
                                    )}
                                </Combobox.ListPrimitive>
                            </Combobox.PopupPrimitive>
                        </Combobox.PositionerPrimitive>
                    </Combobox.PortalPrimitive>
                </Combobox.Root>
            </Box>
        );
    },
};

/* -------------------------------------------------------------------------------------------------
 * Refined: one toolbar (search + filter disclosure), filters that remember their state,
 * an always-visible result bar (count + sort), and an empty state that offers a way out.
 * -----------------------------------------------------------------------------------------------*/

interface PickerShellProps<Item> {
    label: string;
    noun: string;
    unit: string;
    items: Item[];
    filteredItems: Item[];
    value: Item | null;
    onValueChange: (value: Item | null) => void;
    onQueryChange: (query: string) => void;
    query: string;
    getLabel: (item: Item) => string;
    getId: (item: Item) => string;
    renderItem: (item: Item) => ReactNode;
    filters: ReactNode;
    activeFilterCount: number;
    onResetFilters: () => void;
    sort?: ReactNode;
}

const PickerShell = <Item,>(props: PickerShellProps<Item>) => {
    const { label, noun, unit, items, filteredItems, value, getLabel, getId, renderItem } = props;
    const { filters, activeFilterCount, onResetFilters, sort, query } = props;
    const labelId = useId();
    const triggerId = useId();
    const [filtersOpen, setFiltersOpen] = useState(false);

    const filterActive = activeFilterCount > 0;
    const emptyMessage = query
        ? `‘${query}’와 일치하는 ${noun}가 없어요`
        : `조건에 맞는 ${noun}가 없어요`;

    return (
        <VStack $css={{ gap: '$050', margin: '40px', alignItems: 'flex-start' }}>
            <Text id={labelId} typography="subtitle2" foreground="normal">
                {label}
            </Text>
            <Combobox.Root
                items={items}
                filteredItems={filteredItems}
                value={value}
                onValueChange={props.onValueChange}
                onInputValueChange={props.onQueryChange}
                itemToStringLabel={getLabel}
                isItemEqualToValue={(a, b) => getId(a) === getId(b)}
                placeholder={`${label} 이름으로 검색`}
                aria-label={`${label} 검색`}
                defaultOpen
            >
                <Combobox.TriggerPrimitive
                    id={triggerId}
                    aria-labelledby={`${labelId} ${triggerId}`}
                    $css={{ width: 'auto', maxWidth: '360px', color: '$fg-normal' }}
                    render={<Button variant="outline" colorPalette="secondary" />}
                >
                    <>
                        <Text
                            typography="body2"
                            $css={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {value ? getLabel(value) : `${label} 선택`}
                        </Text>
                        <ChevronDownOutlineIcon />
                    </>
                </Combobox.TriggerPrimitive>

                <Combobox.PortalPrimitive>
                    <Combobox.PositionerPrimitive>
                        <Combobox.PopupPrimitive
                            $css={{ width: 'min(360px, var(--available-width))', padding: '0' }}
                        >
                            <Collapsible.Root open={filtersOpen} onOpenChange={setFiltersOpen}>
                                <HStack
                                    $css={{ gap: '$100', padding: '$150', alignItems: 'center' }}
                                >
                                    <Combobox.InputGroupPrimitive>
                                        <SearchOutlineIcon />
                                        <Combobox.InputPrimitive />
                                    </Combobox.InputGroupPrimitive>
                                    <Collapsible.Trigger
                                        render={
                                            <Button variant="outline" colorPalette="secondary" />
                                        }
                                        $css={{ flexShrink: 0 }}
                                    >
                                        필터
                                        {filterActive && (
                                            <Badge size="sm" colorPalette="primary" shape="pill">
                                                {activeFilterCount}
                                            </Badge>
                                        )}
                                        <ChevronDownOutlineIcon
                                            style={{ rotate: filtersOpen ? '180deg' : '0deg' }}
                                        />
                                    </Collapsible.Trigger>
                                </HStack>
                                <Collapsible.Panel>
                                    <VStack
                                        $css={{
                                            gap: '$150',
                                            paddingInline: '$150',
                                            paddingBottom: '$150',
                                        }}
                                    >
                                        {filters}
                                        {filterActive && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                colorPalette="secondary"
                                                onClick={onResetFilters}
                                                $css={{ alignSelf: 'flex-end' }}
                                            >
                                                필터 초기화
                                            </Button>
                                        )}
                                    </VStack>
                                </Collapsible.Panel>
                            </Collapsible.Root>

                            <HStack
                                $css={{
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    paddingInline: '$150',
                                    paddingBlock: '$100',
                                    borderTopWidth: '1px',
                                    borderTopStyle: 'solid',
                                    borderColor: '$border-normal',
                                }}
                            >
                                <Text typography="body3" foreground="hint" role="status">
                                    {noun} {filteredItems.length}
                                    {unit}
                                    {filterActive &&
                                        !filtersOpen &&
                                        ` · 필터 ${activeFilterCount}개 적용`}
                                </Text>
                                {sort}
                            </HStack>

                            <Combobox.Empty>
                                <VStack
                                    $css={{
                                        gap: '$100',
                                        alignItems: 'flex-start',
                                        paddingBlock: '$100',
                                    }}
                                >
                                    {emptyMessage}
                                    {filterActive && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            colorPalette="secondary"
                                            onClick={onResetFilters}
                                        >
                                            필터 초기화
                                        </Button>
                                    )}
                                </VStack>
                            </Combobox.Empty>
                            <Combobox.ListPrimitive $css={{ padding: '$050' }}>
                                {(item: Item) => (
                                    <Combobox.ItemPrimitive
                                        key={getId(item)}
                                        value={item}
                                        $css={{ height: 'auto', paddingBlock: '$100', gap: '$100' }}
                                    >
                                        {renderItem(item)}
                                        <Combobox.ItemIndicatorPrimitive />
                                    </Combobox.ItemPrimitive>
                                )}
                            </Combobox.ListPrimitive>
                        </Combobox.PopupPrimitive>
                    </Combobox.PositionerPrimitive>
                </Combobox.PortalPrimitive>
            </Combobox.Root>
        </VStack>
    );
};

const matches = (text: string, query: string) =>
    text.toLowerCase().includes(query.trim().toLowerCase());

const groups = { all: '전체 그룹', a: 'A 그룹', b: 'B 그룹' };
const ranks = { all: '전체', top: '상위', bottom: '하위' };
const rankUnits = { percent: '%', count: '명' };

const scoredApplicants = [
    { id: '1', name: '김구르미', email: 'goormi.kim@example.com', group: 'a' },
    { id: '2', name: '김구르미', email: 'goormi.k2@example.com', group: 'b' },
    { id: '3', name: '김구르미', email: 'kgr.dev@example.com', group: 'a' },
    { id: '4', name: '이구름', email: 'cloud@example.com', group: 'b' },
];
type ScoredApplicant = (typeof scoredApplicants)[number];

export const ApplicantPickerRefined = {
    render: () => {
        const [value, setValue] = useState<ScoredApplicant | null>(null);
        const [query, setQuery] = useState('');
        const [group, setGroup] = useState('all');
        const [rank, setRank] = useState('all');
        const [rankValue, setRankValue] = useState('');
        const [rankUnit, setRankUnit] = useState('percent');

        const activeFilterCount = Number(group !== 'all') + Number(rank !== 'all');
        const filteredItems = scoredApplicants.filter(
            (a) =>
                (matches(a.name, query) || matches(a.email, query)) &&
                (group === 'all' || a.group === group),
        );
        const resetFilters = () => {
            setGroup('all');
            setRank('all');
            setRankValue('');
        };

        return (
            <PickerShell
                label="응시자"
                noun="응시자"
                unit="명"
                items={scoredApplicants}
                filteredItems={filteredItems}
                value={value}
                onValueChange={setValue}
                query={query}
                onQueryChange={setQuery}
                getLabel={(a) => `${a.name} (${a.email})`}
                getId={(a) => a.id}
                activeFilterCount={activeFilterCount}
                onResetFilters={resetFilters}
                renderItem={(a) => (
                    <VStack $css={{ flex: 1, minWidth: 0 }}>
                        <Text typography="subtitle1">{a.name}</Text>
                        <Text typography="body3" foreground="hint">
                            {a.email}
                        </Text>
                    </VStack>
                )}
                filters={
                    <>
                        <Field.Root>
                            <Field.Label>지원자 그룹</Field.Label>
                            <Select.Root
                                items={groups}
                                value={group}
                                onValueChange={(v) => setGroup(v as string)}
                            >
                                <Select.Trigger />
                                <Select.Popup>
                                    {Object.entries(groups).map(([k, v]) => (
                                        <Select.Item key={k} value={k}>
                                            {v}
                                        </Select.Item>
                                    ))}
                                </Select.Popup>
                            </Select.Root>
                        </Field.Root>
                        <Field.Root>
                            <Field.Label>성적 기준</Field.Label>
                            <Select.Root
                                items={ranks}
                                value={rank}
                                onValueChange={(v) => setRank(v as string)}
                            >
                                <Select.Trigger />
                                <Select.Popup>
                                    {Object.entries(ranks).map(([k, v]) => (
                                        <Select.Item key={k} value={k}>
                                            {v}
                                        </Select.Item>
                                    ))}
                                </Select.Popup>
                            </Select.Root>
                        </Field.Root>
                        {rank !== 'all' && (
                            <HStack $css={{ gap: '$100', alignItems: 'flex-end' }}>
                                <Field.Root $css={{ flex: 1 }}>
                                    <Field.Label>
                                        {ranks[rank as keyof typeof ranks]} 기준값
                                    </Field.Label>
                                    <TextInput
                                        inputMode="numeric"
                                        placeholder="10"
                                        value={rankValue}
                                        onValueChange={setRankValue}
                                    />
                                </Field.Root>
                                <Field.Root $css={{ width: '96px' }}>
                                    <Field.Label>단위</Field.Label>
                                    <Select.Root
                                        items={rankUnits}
                                        value={rankUnit}
                                        onValueChange={(v) => setRankUnit(v as string)}
                                    >
                                        <Select.Trigger />
                                        <Select.Popup>
                                            {Object.entries(rankUnits).map(([k, v]) => (
                                                <Select.Item key={k} value={k}>
                                                    {v}
                                                </Select.Item>
                                            ))}
                                        </Select.Popup>
                                    </Select.Root>
                                </Field.Root>
                            </HStack>
                        )}
                    </>
                }
            />
        );
    },
};

const sorts = { default: '기본 순', suspicious: '의심 먼저', title: '제목 순' };
const kinds = { all: '전체 종류', choice: '객관식', code: '코딩' };
const suspicionOptions = { all: '전체', suspicious: '의심만' };

const refinedQuestions = [
    {
        id: 'q1',
        title: '배열에서 두 수의 합 찾기',
        meta: '문제 1 · 코딩',
        kind: 'code',
        suspicious: true,
    },
    {
        id: 'q2',
        title: '시간 복잡도 고르기',
        meta: '문제 2 · 객관식',
        kind: 'choice',
        suspicious: false,
    },
    {
        id: 'q3',
        title: '정렬된 두 연결 리스트를 하나로 합치고, 중복된 노드를 제거한 뒤 길이를 반환하기',
        meta: '문제 3 · 코딩',
        kind: 'code',
        suspicious: false,
    },
    {
        id: 'q4',
        title: 'HTTP 상태 코드 고르기',
        meta: '문제 4 · 객관식',
        kind: 'choice',
        suspicious: true,
    },
];
type RefinedQuestion = (typeof refinedQuestions)[number];

export const QuestionPickerRefined = {
    render: () => {
        const [value, setValue] = useState<RefinedQuestion | null>(null);
        const [query, setQuery] = useState('');
        const [kind, setKind] = useState('all');
        const [suspicion, setSuspicion] = useState('all');
        const [sort, setSort] = useState('default');

        const activeFilterCount = Number(kind !== 'all') + Number(suspicion !== 'all');
        const filteredItems = refinedQuestions
            .filter(
                (q) =>
                    matches(q.title, query) &&
                    (kind === 'all' || q.kind === kind) &&
                    (suspicion === 'all' || q.suspicious),
            )
            .sort((a, b) => {
                if (sort === 'suspicious') return Number(b.suspicious) - Number(a.suspicious);
                if (sort === 'title') return a.title.localeCompare(b.title, 'ko');
                return 0;
            });

        return (
            <PickerShell
                label="문제"
                noun="문제"
                unit="개"
                items={refinedQuestions}
                filteredItems={filteredItems}
                value={value}
                onValueChange={setValue}
                query={query}
                onQueryChange={setQuery}
                getLabel={(q) => q.title}
                getId={(q) => q.id}
                activeFilterCount={activeFilterCount}
                onResetFilters={() => {
                    setKind('all');
                    setSuspicion('all');
                }}
                sort={
                    <Select.Root
                        size="sm"
                        items={sorts}
                        value={sort}
                        onValueChange={(v) => setSort(v as string)}
                    >
                        <Select.Trigger aria-label="정렬" />
                        <Select.Popup>
                            {Object.entries(sorts).map(([k, v]) => (
                                <Select.Item key={k} value={k}>
                                    {v}
                                </Select.Item>
                            ))}
                        </Select.Popup>
                    </Select.Root>
                }
                renderItem={(q) => (
                    <>
                        <VStack $css={{ flex: 1, minWidth: 0 }}>
                            <Text
                                typography="subtitle1"
                                style={{
                                    wordBreak: 'keep-all',
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden',
                                }}
                            >
                                {q.title}
                            </Text>
                            <Text typography="body3" foreground="hint">
                                {q.meta}
                            </Text>
                        </VStack>
                        {q.suspicious && (
                            <Badge size="sm" colorPalette="danger" $css={{ flexShrink: 0 }}>
                                의심
                            </Badge>
                        )}
                    </>
                )}
                filters={
                    <HStack $css={{ gap: '$100' }}>
                        <Field.Root $css={{ flex: 1 }}>
                            <Field.Label>문제 종류</Field.Label>
                            <Select.Root
                                items={kinds}
                                value={kind}
                                onValueChange={(v) => setKind(v as string)}
                            >
                                <Select.Trigger />
                                <Select.Popup>
                                    {Object.entries(kinds).map(([k, v]) => (
                                        <Select.Item key={k} value={k}>
                                            {v}
                                        </Select.Item>
                                    ))}
                                </Select.Popup>
                            </Select.Root>
                        </Field.Root>
                        <Field.Root $css={{ flex: 1 }}>
                            <Field.Label>부정행위 의심</Field.Label>
                            <Select.Root
                                items={suspicionOptions}
                                value={suspicion}
                                onValueChange={(v) => setSuspicion(v as string)}
                            >
                                <Select.Trigger />
                                <Select.Popup>
                                    {Object.entries(suspicionOptions).map(([k, v]) => (
                                        <Select.Item key={k} value={k}>
                                            {v}
                                        </Select.Item>
                                    ))}
                                </Select.Popup>
                            </Select.Root>
                        </Field.Root>
                    </HStack>
                }
            />
        );
    },
};
