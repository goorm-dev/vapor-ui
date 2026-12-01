import type { ReactNode } from 'react';
import { useRef, useState } from 'react';

import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import type { Meta } from '@storybook/react-vite';
import {
    ChevronDownOutlineIcon,
    CloseOutlineIcon,
    RefreshOutlineIcon,
    SearchOutlineIcon,
} from '@vapor-ui/icons';

import { Combobox } from '.';
import { Badge } from '../badge';
import { Box } from '../box';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Grid } from '../grid';
import { HStack } from '../h-stack';
import { Text } from '../text';
import { VStack } from '../v-stack';

// Scratch story: Combobox.Root pins multiple={false}, so a multiple Base UI Root is nested inside it.
// The outer Root only feeds Vapor context (size, placeholder, aria-label, readOnly); the inner Root owns selection.
export default { title: 'Combobox Exploration/Multi Select' } satisfies Meta;

const languages = ['JavaScript', 'TypeScript', 'Python', 'Java', 'Rust', 'Go', 'Swift', 'Kotlin'];

const renderItem = (item: string) => (
    <Combobox.Item key={item} value={item}>
        {item}
    </Combobox.Item>
);

interface MultiRootProps {
    label: string;
    items?: unknown[];
    popup?: ReactNode;
    value: string[];
    onValueChange: (value: string[]) => void;
    readOnly?: boolean;
    disabled?: boolean;
    children: ReactNode;
}

const MultiRoot = ({
    label,
    items = languages,
    popup,
    value,
    onValueChange,
    readOnly,
    disabled,
    children,
}: MultiRootProps) => (
    <Combobox.Root aria-label={label} placeholder="언어 검색" readOnly={readOnly}>
        <BaseCombobox.Root
            multiple
            items={items}
            value={value}
            onValueChange={onValueChange}
            readOnly={readOnly}
            disabled={disabled}
        >
            {children}
            {popup ?? (
                <Combobox.Popup>
                    <Combobox.Empty>찾는 언어가 없어요</Combobox.Empty>
                    {renderItem}
                </Combobox.Popup>
            )}
        </BaseCombobox.Root>
    </Combobox.Root>
);

const removeButtonStyle = {
    display: 'inline-flex',
    padding: 0,
    border: 0,
    background: 'none',
    color: 'inherit',
    cursor: 'pointer',
} as const;

const Chip = ({ value }: { value: string }) => (
    <BaseCombobox.Chip aria-label={value} render={<Badge size="sm" colorPalette="hint" />}>
        {value}
        <BaseCombobox.ChipRemove aria-label={`${value} 지우기`} style={removeButtonStyle}>
            <CloseOutlineIcon size={12} />
        </BaseCombobox.ChipRemove>
    </BaseCombobox.Chip>
);

const chipRow = { display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 } as const;

/* ---------------------------------------------------------------------------------------------- */

const Option = ({
    title,
    notes,
    children,
}: {
    title: string;
    notes: string[];
    children: ReactNode;
}) => (
    <VStack $css={{ gap: '$150', width: '320px' }}>
        <Text typography="heading6">{title}</Text>
        {children}
        <VStack $css={{ gap: '$050' }}>
            {notes.map((note) => (
                <Text key={note} typography="body3" foreground="hint">
                    {note}
                </Text>
            ))}
        </VStack>
    </VStack>
);

const INITIAL = ['TypeScript', 'Python', 'Rust', 'Go'];

/** A. Chips wrap inside the input; the field grows taller. Base UI's own pattern. */
const ChipsInside = () => {
    const [value, setValue] = useState(INITIAL);

    return (
        <MultiRoot label="A 언어" value={value} onValueChange={setValue}>
            <Combobox.InputGroupPrimitive
                $css={{ height: 'auto', minHeight: '40px', paddingBlock: '$075' }}
            >
                <BaseCombobox.Chips style={{ ...chipRow, flex: 1, flexWrap: 'wrap' }}>
                    <BaseCombobox.Value>
                        {(selected: string[]) => selected.map((v) => <Chip key={v} value={v} />)}
                    </BaseCombobox.Value>
                    <Combobox.InputPrimitive
                        placeholder={value.length ? '' : undefined}
                        $css={{ flex: 1, minWidth: '64px' }}
                    />
                </BaseCombobox.Chips>
                <Combobox.ClearPrimitive aria-label="모두 지우기" />
                <Combobox.TriggerPrimitive />
            </Combobox.InputGroupPrimitive>
        </MultiRoot>
    );
};

/** B. Chips stay on one line: the first N show, the rest collapse into a "+N" badge. */
const ChipsCollapsed = () => {
    const [value, setValue] = useState(INITIAL);
    const VISIBLE = 2; // ponytail: fixed count; measure width if labels vary a lot

    return (
        <MultiRoot label="B 언어" value={value} onValueChange={setValue}>
            <Combobox.InputGroupPrimitive>
                <BaseCombobox.Chips style={{ ...chipRow, flex: 1 }}>
                    <BaseCombobox.Value>
                        {(selected: string[]) => (
                            <>
                                {selected.slice(0, VISIBLE).map((v) => (
                                    <Chip key={v} value={v} />
                                ))}
                                {selected.length > VISIBLE && (
                                    <Badge
                                        size="sm"
                                        colorPalette="primary"
                                        title={selected.slice(VISIBLE).join(', ')}
                                    >
                                        +{selected.length - VISIBLE}
                                    </Badge>
                                )}
                            </>
                        )}
                    </BaseCombobox.Value>
                    <Combobox.InputPrimitive
                        placeholder={value.length ? '' : undefined}
                        $css={{ flex: 1, minWidth: '48px' }}
                    />
                </BaseCombobox.Chips>
                <Combobox.ClearPrimitive aria-label="모두 지우기" />
                <Combobox.TriggerPrimitive />
            </Combobox.InputGroupPrimitive>
        </MultiRoot>
    );
};

/** C. The input stays a plain search box; chips live in a row under it. */
const ChipsBelow = () => {
    const [value, setValue] = useState(INITIAL);

    return (
        <MultiRoot label="C 언어" value={value} onValueChange={setValue}>
            <VStack $css={{ gap: '$100' }}>
                <Combobox.InputGroup />
                <BaseCombobox.Chips style={{ ...chipRow, flexWrap: 'wrap' }}>
                    <BaseCombobox.Value>
                        {(selected: string[]) => selected.map((v) => <Chip key={v} value={v} />)}
                    </BaseCombobox.Value>
                </BaseCombobox.Chips>
            </VStack>
        </MultiRoot>
    );
};

export const BadgePlacement = {
    render: () => (
        <HStack $css={{ gap: '$500', padding: '$400', alignItems: 'flex-start' }}>
            <Option
                title="A. 입력창 안, 줄바꿈"
                notes={[
                    '+ 선택값이 전부 보이고, Backspace로 마지막 칩을 지울 수 있다 (Base UI 기본 동작)',
                    '- 선택이 늘면 입력창 높이가 바뀌어 아래 레이아웃이 밀린다',
                    '- 현재 InputGroup은 height 고정이라 $css로 height: auto를 덮어써야 한다',
                ]}
            >
                <ChipsInside />
            </Option>
            <Option
                title="B. 입력창 안, 한 줄 + '+N'"
                notes={[
                    '+ 높이가 고정돼 폼·필터 바에 넣기 좋다',
                    '- 숨은 값은 팝업의 체크 표시나 title 툴팁으로만 확인된다',
                    '- 라벨이 긴 언어면 2개도 넘칠 수 있다 (실제 폭 측정이 필요해질 수 있음)',
                ]}
            >
                <ChipsCollapsed />
            </Option>
            <Option
                title="C. 입력창 아래 별도 영역"
                notes={[
                    '+ 입력창이 단일 선택과 똑같이 생겨 검색 동작이 명확하다',
                    '- 팝업이 열리면 입력창 바로 아래 칩 목록을 덮는다',
                    '- 칩이 입력과 떨어져 있어 Backspace로 지우는 동작이 없다',
                ]}
            >
                <ChipsBelow />
            </Option>
        </HStack>
    ),
};

/* ---------------------------------------------------------------------------------------------- */

interface ClearCase {
    title: string;
    now: string;
    proposal: string;
    node: ReactNode;
}

const SingleCase = (props: Combobox.Root.Props<string>) => (
    <Combobox.Root items={languages} placeholder="언어 검색" aria-label="언어" {...props}>
        <Combobox.InputGroup />
        <Combobox.Popup>{renderItem}</Combobox.Popup>
    </Combobox.Root>
);

const MultiCase = ({ initial }: { initial: string[] }) => {
    const [value, setValue] = useState(initial);
    return (
        <MultiRoot label="언어" value={value} onValueChange={setValue}>
            <Combobox.InputGroupPrimitive>
                <BaseCombobox.Chips style={{ ...chipRow, flex: 1 }}>
                    <BaseCombobox.Value>
                        {(selected: string[]) => selected.map((v) => <Chip key={v} value={v} />)}
                    </BaseCombobox.Value>
                    <Combobox.InputPrimitive
                        placeholder={value.length ? '' : undefined}
                        $css={{ flex: 1, minWidth: '32px' }}
                    />
                </BaseCombobox.Chips>
                <Combobox.ClearPrimitive aria-label="모두 지우기" />
                <Combobox.TriggerPrimitive />
            </Combobox.InputGroupPrimitive>
        </MultiRoot>
    );
};

const clearCases: ClearCase[] = [
    {
        title: '단일 · 비어 있음',
        now: '안 보임',
        proposal: '안 보임 (지울 값이 없다)',
        node: <SingleCase />,
    },
    {
        title: '단일 · 검색어만 입력, 선택 안 함',
        now: '안 보임 (Base UI는 single 모드에서 선택값만 본다)',
        proposal: '안 보임. 검색어는 지우기보다 계속 타이핑하는 대상',
        node: <SingleCase defaultInputValue="Ty" />,
    },
    {
        title: '단일 · 선택됨',
        now: '보임',
        proposal: '보임',
        node: <SingleCase defaultValue="TypeScript" />,
    },
    {
        title: '단일 · 선택됨 · required',
        now: '보임',
        proposal: '보임. 지운 뒤 제출 시 invalid로 안내 (선택을 되돌릴 길을 막지 않는다)',
        node: <SingleCase defaultValue="TypeScript" required />,
    },
    {
        title: '단일 · 선택됨 · readOnly',
        now: '안 보임 (Vapor가 null 반환)',
        proposal: '안 보임',
        node: <SingleCase defaultValue="TypeScript" readOnly />,
    },
    {
        title: '단일 · 선택됨 · disabled',
        now: '보임 (그룹째 흐려짐)',
        proposal: '결정 필요: readOnly처럼 숨길지, TextInput 등과 맞춰 둘지',
        node: <SingleCase defaultValue="TypeScript" disabled />,
    },
    {
        title: '다중 · 1개 선택',
        now: '보임 (Base UI: 칩이 1개 이상)',
        proposal: '보임. 2개부터로 바꾸면 1→2개 때 버튼이 튀어나와 레이아웃이 흔들린다',
        node: <MultiCase initial={['TypeScript']} />,
    },
    {
        title: '다중 · 여러 개 선택',
        now: '보임',
        proposal: '보임. 이름은 "모두 지우기"로, 칩의 X(개별 삭제)와 구분',
        node: <MultiCase initial={['TypeScript', 'Go']} />,
    },
];

export const ClearButtonCases = {
    render: () => (
        <Box $css={{ padding: '$400' }}>
            <Grid.Root templateColumns="repeat(4, 260px)" $css={{ gap: '$400' }}>
                {clearCases.map((c) => (
                    <Grid.Item key={c.title}>
                        <VStack $css={{ gap: '$100' }}>
                            <Text typography="subtitle1">{c.title}</Text>
                            {c.node}
                            <Text typography="body3" foreground="hint">
                                지금: {c.now}
                            </Text>
                            <Text typography="body3">제안: {c.proposal}</Text>
                        </VStack>
                    </Grid.Item>
                ))}
            </Grid.Root>
        </Box>
    ),
};

/* ---------------------------------------------------------------------------------------------- */

interface FruitGroup {
    value: string;
    items: string[];
}

const fruitGroups: FruitGroup[] = [
    { value: '그룹 A', items: ['Apple', 'Banana', 'Blueberry'] },
    { value: '그룹 B', items: ['Cherry', 'Grape', 'Lemon'] },
];

const FRUIT_INITIAL = ['Apple', 'Banana', 'Cherry'];

/** Grouped, checkbox-style list with a reset footer. Built from primitives because Combobox.Popup puts every child inside the scrolling list. */
const GroupedPopup = ({
    value,
    onReset,
    header,
    width,
}: {
    value: string[];
    onReset: () => void;
    header?: ReactNode;
    width?: string;
}) => (
    <Combobox.PortalPrimitive>
        <Combobox.PositionerPrimitive>
            <Combobox.PopupPrimitive $css={{ width }}>
                {header}
                <Combobox.Empty>찾는 과일이 없어요</Combobox.Empty>
                <Combobox.ListPrimitive>
                    {(group: FruitGroup, index: number) => (
                        <Box key={group.value}>
                            {index > 0 && <Combobox.Separator />}
                            <Combobox.Group items={group.items}>
                                <Combobox.GroupLabel>
                                    {group.value} ·{' '}
                                    {group.items.filter((i) => value.includes(i)).length}개
                                </Combobox.GroupLabel>
                                {(item: string) => (
                                    <Combobox.ItemPrimitive key={item} value={item}>
                                        {/* Decorative: the option itself carries aria-selected. */}
                                        <Checkbox.Root
                                            checked={value.includes(item)}
                                            tabIndex={-1}
                                            aria-hidden
                                            $css={{ pointerEvents: 'none' }}
                                        />
                                        {item}
                                    </Combobox.ItemPrimitive>
                                )}
                            </Combobox.Group>
                        </Box>
                    )}
                </Combobox.ListPrimitive>
                <HStack $css={{ justifyContent: 'flex-end', padding: '$100' }}>
                    <Button
                        size="sm"
                        variant="ghost"
                        colorPalette="secondary"
                        disabled={value.length === 0}
                        onClick={onReset}
                    >
                        <RefreshOutlineIcon />
                        초기화
                    </Button>
                </HStack>
            </Combobox.PopupPrimitive>
        </Combobox.PositionerPrimitive>
    </Combobox.PortalPrimitive>
);

/** 1. Search trigger: the field already has an X, so the footer reset is a second copy of it. */
const SearchTriggerWithReset = () => {
    const [value, setValue] = useState(FRUIT_INITIAL);

    return (
        <MultiRoot
            label="검색 트리거 과일"
            items={fruitGroups}
            value={value}
            onValueChange={setValue}
            popup={<GroupedPopup value={value} onReset={() => setValue([])} />}
        >
            <Combobox.InputGroupPrimitive
                $css={{ height: 'auto', minHeight: '40px', paddingBlock: '$075' }}
            >
                <BaseCombobox.Chips style={{ ...chipRow, flex: 1, flexWrap: 'wrap' }}>
                    <BaseCombobox.Value>
                        {(selected: string[]) => selected.map((v) => <Chip key={v} value={v} />)}
                    </BaseCombobox.Value>
                    <Combobox.InputPrimitive
                        placeholder={value.length ? '' : '과일 검색'}
                        $css={{ flex: 1, minWidth: '64px' }}
                    />
                </BaseCombobox.Chips>
                <Combobox.ClearPrimitive aria-label="모두 지우기" />
                <Combobox.TriggerPrimitive />
            </Combobox.InputGroupPrimitive>
        </MultiRoot>
    );
};

/** 2. Button trigger: search lives in the popup and the field has no X, so the footer is the only reset. */
const ButtonTriggerWithReset = () => {
    const [value, setValue] = useState(FRUIT_INITIAL);
    const inputRef = useRef<HTMLInputElement>(null);

    // The reset button disables itself once pressed, which would drop keyboard focus to <body>.
    const reset = () => {
        setValue([]);
        inputRef.current?.focus();
    };

    return (
        <MultiRoot
            label="버튼 트리거 과일"
            items={fruitGroups}
            value={value}
            onValueChange={setValue}
            popup={
                <GroupedPopup
                    value={value}
                    onReset={reset}
                    width="280px"
                    header={
                        <Box $css={{ padding: '$100' }}>
                            <Combobox.InputGroupPrimitive>
                                <SearchOutlineIcon />
                                <Combobox.InputPrimitive ref={inputRef} placeholder="과일 검색" />
                            </Combobox.InputGroupPrimitive>
                        </Box>
                    }
                />
            }
        >
            <Combobox.TriggerPrimitive
                aria-label="과일"
                // Hug the content and sit at the start, like a filter button; a stretched button centres its label.
                $css={{ width: 'auto', alignSelf: 'flex-start', color: '$fg-normal' }}
                render={<Button variant="outline" colorPalette="secondary" />}
            >
                <>
                    과일
                    {value.length > 0 && (
                        <Badge size="sm" colorPalette="primary" shape="pill">
                            {value.length}
                        </Badge>
                    )}
                    <ChevronDownOutlineIcon />
                </>
            </Combobox.TriggerPrimitive>
        </MultiRoot>
    );
};

export const PopupReset = {
    render: () => (
        <HStack $css={{ gap: '$500', padding: '$400', alignItems: 'flex-start' }}>
            <Option
                title="1. 검색 트리거 + 필드 X + 팝업 초기화"
                notes={[
                    '- 필드 X와 팝업 초기화가 같은 일을 한다 (둘 다 선택 전부 해제)',
                    '- 포커스가 입력창에 있어 Tab을 누르면 팝업이 닫힌다. 초기화 버튼에 키보드로 갈 수 없다',
                    '→ 필드 X만 두고 팝업 초기화는 뺀다',
                ]}
            >
                <SearchTriggerWithReset />
            </Option>
            <Option
                title="2. 버튼 트리거 + 팝업 초기화"
                notes={[
                    '+ 트리거가 버튼이라 필드 X를 둘 자리가 없다. 팝업 초기화가 유일한 해제 수단',
                    '+ 선택 수는 트리거 안 Badge로 보여 준다 (칩 대신)',
                    '→ 팝업 초기화를 둔다. 선택이 없으면 숨기지 말고 disabled (footer가 흔들리지 않게)',
                ]}
            >
                <ButtonTriggerWithReset />
            </Option>
        </HStack>
    ),
};
