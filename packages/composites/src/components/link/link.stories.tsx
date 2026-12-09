import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, Text, VStack } from '@vapor-ui/core';

import { Regression } from '~/utils/regressions';

import { Link } from '.';

export default {
    title: 'Composites/Link',
    component: Link,
    argTypes: {
        variant: { control: 'inline-radio', options: ['accent', 'default'] },
        underline: { control: 'inline-radio', options: ['hover', 'always', 'none'] },
        typography: {
            control: 'select',
            options: ['body1', 'body2', 'body3', 'body4', 'subtitle1', 'subtitle2', 'heading6'],
        },
        target: { control: 'inline-radio', options: ['_self', '_blank'] },
    },
} satisfies Meta<typeof Link>;

type Story = StoryObj<typeof Link>;

export const Default: Story = {
    args: {
        children: '링크 텍스트',
        href: '#',
    },
    render: ({ children, ...args }) => <Link {...args}>{children}</Link>,
};

/* -----------------------------------------------------------------------------------------------
 * Test Bed
 * ---------------------------------------------------------------------------------------------- */

const TestBedRender = () => {
    return (
        <VStack $css={{ gap: '$400' }}>
            <Regression.Table
                conditions={[
                    {
                        key: 'variant',
                        label: 'variant',
                        values: ['accent', 'default'] as const,
                        format: (v) => `variant = ${v}`,
                    },
                    {
                        key: 'underline',
                        label: 'underline',
                        values: ['hover', 'always', 'none'] as const,
                        format: (v) => `underline = ${v}`,
                    },
                    {
                        key: 'typography',
                        label: 'typography',
                        values: ['body1', 'body3', 'heading6'] as const,
                        format: (v) => `typography = ${v}`,
                    },
                ]}
                render={(row) => (
                    <Link
                        href="#"
                        variant={row.variant}
                        underline={row.underline}
                        typography={row.typography}
                    >
                        링크 텍스트
                    </Link>
                )}
            />

            <Box $css={{ width: '320px' }}>
                <Text typography="body1">
                    링크는 문장 안에서도 쓸 수 있습니다.{' '}
                    <Link href="#" underline="always">
                        여러 줄로 이어지는 긴 링크 텍스트는 줄바꿈이 되어도 밑줄과 간격이 자연스럽게
                        이어져야 합니다
                    </Link>{' '}
                    뒤에 이어지는 문장입니다.{' '}
                    <Link href="#" variant="default" underline="always">
                        보조 링크
                    </Link>
                    도 같은 줄 높이를 유지합니다.
                </Text>
            </Box>
        </VStack>
    );
};

export const TestBed_Light: Story = {
    render: () => <TestBedRender />,
};

export const TestBed_Dark: Story = {
    globals: { appearance: 'dark' },
    render: () => <TestBedRender />,
};
