import type { CSSProperties } from 'react';
import { useMemo, useState } from 'react';

import type {
    Column,
    ColumnDef,
    OnChangeFn,
    RowData,
    TableFeature,
    Table as TanstackTable,
    Updater,
} from '@tanstack/react-table';
import {
    flexRender,
    getCoreRowModel,
    makeStateUpdater,
    useReactTable,
} from '@tanstack/react-table';
import { Badge, Box, Card, HStack, IconButton, Table } from '@vapor-ui/core';
import { ChevronDoubleLeftOutlineIcon, ChevronDoubleRightOutlineIcon } from '@vapor-ui/icons';

// asdf

export default function Collapsed() {
    const columns = useMemo<ColumnDef<Data>[]>(
        () => [
            {
                header: () => <Box $css={{ textAlign: 'center' }}>ID</Box>,
                accessorKey: 'id',
                cell: ({ row }) => <Box $css={{ textAlign: 'center' }}>{row.index + 1}</Box>,
            },

            {
                header: ({ column }) => {
                    const isCollapsed = column.getIsCollapsed();
                    const IconElement = isCollapsed
                        ? ChevronDoubleRightOutlineIcon
                        : ChevronDoubleLeftOutlineIcon;

                    return (
                        <HStack $css={{ justifyContent: 'space-between', alignItems: 'center' }}>
                            {isCollapsed ? '' : 'Name'}

                            <IconButton
                                aria-label="Toggle Name column"
                                size="sm"
                                variant="ghost"
                                onClick={() => column.toggleCollapsed()}
                                colorPalette="secondary"
                            >
                                <IconElement />
                            </IconButton>
                        </HStack>
                    );
                },
                accessorKey: 'name',
                cell: ({ row, column }) => {
                    const isCollapsed = column.getIsCollapsed();

                    return (
                        <Box
                            $css={{
                                display: isCollapsed ? 'block' : 'flex',
                                width: isCollapsed ? '32px' : '240px',
                                overflow: 'hidden',
                            }}
                            style={{
                                whiteSpace: 'nowrap',
                                textOverflow: 'ellipsis',
                                wordBreak: 'break-all',
                            }}
                        >
                            {row.getValue('name')}
                        </Box>
                    );
                },
            },

            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => {
                    const status = row.getValue<string>('status');

                    return (
                        <Box>
                            <Badge colorPalette={activeness[status]} shape="pill">
                                {status.toUpperCase()}
                            </Badge>
                        </Box>
                    );
                },
            },

            {
                header: () => <Box>Role</Box>,
                accessorKey: 'role',
            },

            {
                header: () => <Box>Last Active</Box>,
                accessorKey: 'last-active',
            },
        ],
        [],
    );

    const [columnCollapsed, setColumnCollapsed] = useState<ColumnCollapsedState>(['name']); // 초기에 접힐 컬럼들

    const table = useReactTable({
        _features: [ColumnCollapsedFeature],
        data: datas,
        columns,
        state: {
            columnPinning: { left: ['id', 'name'] },
            columnCollapsed,
        },
        enableRowSelection: true,
        getCoreRowModel: getCoreRowModel(),
        onColumnCollapsedChange: setColumnCollapsed,
    });

    return (
        <Card.Root $css={{ width: '100%' }}>
            <Card.Body $css={{ overflow: 'auto', padding: '$000' }}>
                <Table.Root $css={{ width: '100%' }}>
                    <Table.ColumnGroup>
                        <Table.Column $css={{ width: '10%' }} />
                        <Table.Column $css={{ width: '10%' }} />
                    </Table.ColumnGroup>

                    <Table.Header>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <Table.Row key={headerGroup.id}>
                                {headerGroup.headers.map((header) => (
                                    <Table.Heading
                                        key={header.id}
                                        ref={(thElem) =>
                                            columnSizingHandler(thElem, table, header.column)
                                        }
                                        $css={{ backgroundColor: '$basic-gray-050' }}
                                        style={{ ...getCommonPinningStyles(header.column) }}
                                    >
                                        {flexRender(
                                            header.column.columnDef.header,
                                            header.getContext(),
                                        )}
                                    </Table.Heading>
                                ))}
                            </Table.Row>
                        ))}
                    </Table.Header>

                    <Table.Body>
                        {table.getRowModel().rows.map((row) => {
                            return (
                                <Table.Row key={row.id}>
                                    {row.getVisibleCells().map((cell) => (
                                        <Table.Cell
                                            key={cell.id}
                                            style={{ ...getCommonPinningStyles(cell.column) }}
                                        >
                                            {flexRender(
                                                cell.column.columnDef.cell,
                                                cell.getContext(),
                                            )}
                                        </Table.Cell>
                                    ))}
                                </Table.Row>
                            );
                        })}
                    </Table.Body>
                </Table.Root>
            </Card.Body>
        </Card.Root>
    );
}

/* -----------------------------------------------------------------------------------------------*/

type Data = {
    name: string;
    status: 'active' | 'inactive';
    role: string;
    'last-active': string;
};

const datas: Data[] = [
    { name: 'Olivia Park', status: 'active', role: 'designer', 'last-active': '2 hours ago' },
    { name: 'Ethan Kim', status: 'active', role: 'developer', 'last-active': '3 days ago' },
    { name: 'Mia Choi', status: 'inactive', role: 'developer', 'last-active': '10 minutes ago' },
    { name: 'Noah Lee', status: 'active', role: 'designer', 'last-active': '1 day ago' },
    { name: 'Ava Jung', status: 'active', role: 'developer', 'last-active': '5 days ago' },
    { name: 'Liam Han', status: 'inactive', role: 'developer', 'last-active': '5 days ago' },
    { name: 'Emma Seo', status: 'active', role: 'designer', 'last-active': '7 days ago' },
    { name: 'Mason Yoo', status: 'active', role: 'designer', 'last-active': '30 minutes ago' },
    { name: 'Sophia Lim', status: 'inactive', role: 'designer', 'last-active': '4 hours ago' },
    { name: 'Lucas Park', status: 'active', role: 'developer', 'last-active': '1 hour ago' },
];

const getCommonPinningStyles = (column: Column<Data>): CSSProperties => {
    const isPinned = column.getIsPinned();
    const lastPinnedColumn = isPinned === 'left' && column.getIsLastColumn('left');

    return {
        boxShadow: lastPinnedColumn ? '-3px 0 0 0 rgba(0, 0, 0, 0.06) inset' : undefined,
        left: isPinned === 'left' ? `${column.getStart('left')}px` : undefined,
        position: isPinned ? 'sticky' : 'unset',
        zIndex: isPinned ? 1 : undefined,
    };
};

const activeness: Record<string, Badge.Props['colorPalette']> = {
    active: 'success',
    inactive: 'hint',
};

const columnSizingHandler = (
    thElem: HTMLTableCellElement | null,
    table: TanstackTable<Data>,
    column: Column<Data>,
) => {
    if (!thElem) return;

    const currentSize = table.getState().columnSizing[column.id];
    const elementWidth = thElem.getBoundingClientRect().width;

    if (currentSize === elementWidth) return;

    table.setColumnSizing((prevSizes) => ({
        ...prevSizes,
        [column.id]: elementWidth,
    }));
};

/* -----------------------------------------------------------------------------------------------*/

export type ColumnCollapsedState = string[];

export interface ColumnCollapsedTableState {
    columnCollapsed: ColumnCollapsedState;
}

export interface ColumnCollapsedOptions {
    enableColumnCollapsed?: boolean;
    onColumnCollapsedChange?: OnChangeFn<ColumnCollapsedState>;
}

export interface ColumnCollapsedColumnInstance {
    getIsCollapsed: () => boolean;
    toggleCollapsed: () => void;
}

/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/react-table' {
    interface TableState extends ColumnCollapsedTableState {}
    interface TableOptionsResolved<TData extends RowData> extends ColumnCollapsedOptions {}
    interface Column<
        TData extends RowData,
        TValue = unknown,
    > extends ColumnCollapsedColumnInstance {}
}
/* eslint-enable @typescript-eslint/no-unused-vars */

export const ColumnCollapsedFeature: TableFeature<unknown> = {
    getInitialState: (state): ColumnCollapsedTableState => {
        return {
            columnCollapsed: [],
            ...state,
        };
    },

    getDefaultOptions: <TData extends RowData>(
        table: TanstackTable<TData>,
    ): ColumnCollapsedOptions => {
        return {
            enableColumnCollapsed: true,
            onColumnCollapsedChange: makeStateUpdater('columnCollapsed', table),
        };
    },

    createColumn: <TData extends RowData>(
        column: Column<TData, unknown>,
        table: TanstackTable<TData>,
    ): void => {
        column.getIsCollapsed = () => {
            return table.getState().columnCollapsed?.includes(column.id) ?? false;
        };

        column.toggleCollapsed = () => {
            const currentState = column.getIsCollapsed();
            const updater: Updater<ColumnCollapsedState> = (old) => {
                if (currentState) return old.filter((id) => id !== column.id);

                return [...old, column.id];
            };
            table.options.onColumnCollapsedChange?.(updater);
        };
    },
};
