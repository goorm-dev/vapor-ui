import type { Meta, StoryObj } from '@storybook/react-vite';
import { HomeOutlineIcon } from '@vapor-ui/icons';

import { Combobox } from '.';
import { Box } from '../box';
import { Grid } from '../grid';

type ComboboxProps = Combobox.Root.Props<string>;

export default {
    title: 'Combobox',
    component: Combobox.Root,
    argTypes: {
        size: {
            control: { type: 'inline-radio' },
            options: ['sm', 'md', 'lg', 'xl'],
        },
        side: {
            control: { type: 'inline-radio' },
            options: ['top', 'bottom', 'left', 'right'],
        },
        align: {
            control: { type: 'inline-radio' },
            options: ['start', 'center', 'end'],
        },
        invalid: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readOnly: { control: 'boolean' },
        required: { control: 'boolean' },
    },
} satisfies Meta<ComboboxProps>;

const fonts = ['Sans-serif', 'Serif', 'Monospace', 'Cursive'];
const languages = ['JavaScript', 'TypeScript', 'Python', 'Java', 'Rust', 'Go', 'Swift'];

const renderItem = (item: string) => (
    <Combobox.Item key={item} value={item}>
        {item}
    </Combobox.Item>
);

export const Default: StoryObj<ComboboxProps> = {
    render: (args) => (
        <Box $css={{ margin: '200px', width: '240px' }}>
            <Combobox.Root
                items={languages}
                placeholder="Select language"
                aria-label="Language"
                {...args}
            >
                <Combobox.InputGroup />

                <Combobox.Popup>
                    <Combobox.Empty>No results found</Combobox.Empty>
                    {renderItem}
                </Combobox.Popup>
            </Combobox.Root>
        </Box>
    ),
};

export const WithTrigger: StoryObj<ComboboxProps> = {
    render: (args) => (
        <Box $css={{ margin: '200px', width: '240px' }}>
            <Combobox.Root
                items={languages}
                placeholder="Select language"
                aria-label="Language"
                {...args}
            >
                <Combobox.Trigger />

                <Combobox.Popup>
                    <Combobox.InputGroup placeholder="Search language" />
                    <Combobox.Empty>No results found</Combobox.Empty>
                    {renderItem}
                </Combobox.Popup>
            </Combobox.Root>
        </Box>
    ),
};

const sides = ['top', 'bottom', 'left', 'right'] as const;
const aligns = ['start', 'center', 'end'] as const;

// Not part of the TestBed: the popups open on click, so the visual regression baseline stays the same.
export const Positioning: StoryObj<ComboboxProps> = {
    render: () => (
        <Grid.Root $css={{ gap: '24px', margin: '200px' }} templateColumns="repeat(3, 240px)">
            {sides.flatMap((side) =>
                aligns.map((align) => (
                    <Grid.Item key={`${side}-${align}`}>
                        <Combobox.Root
                            items={languages}
                            side={side}
                            align={align}
                            placeholder={`${side} / ${align}`}
                            aria-label={`Popup ${side} ${align}`}
                        >
                            <Combobox.InputGroup />

                            <Combobox.Popup>{renderItem}</Combobox.Popup>
                        </Combobox.Root>
                    </Grid.Item>
                )),
            )}
        </Grid.Root>
    ),
};

const stack = { display: 'flex', flexDirection: 'column', gap: '16px' } as const;
// Open examples sit in the first row so their popups fit the 720px VRT viewport and never flip upward.
const openCell = { height: '400px' } as const;

export const TestBed = {
    render: () => {
        return (
            <Box $css={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
                <Grid.Root $css={{ gap: '40px' }} templateColumns="repeat(4, 240px)">
                    <Grid.Item $css={openCell}>
                        <Combobox.Root
                            items={fonts}
                            placeholder="Placeholder"
                            aria-label="Open selected font"
                            defaultValue="Monospace"
                            defaultOpen
                        >
                            <Combobox.InputGroup />
                            <Combobox.Popup>{renderItem}</Combobox.Popup>
                        </Combobox.Root>
                    </Grid.Item>

                    <Grid.Item $css={openCell}>
                        <Combobox.Root
                            items={fonts}
                            placeholder="Placeholder"
                            aria-label="Open empty font"
                            defaultInputValue="zzz"
                            defaultOpen
                        >
                            <Combobox.InputGroup />
                            <Combobox.Popup>
                                <Combobox.Empty>No results found</Combobox.Empty>
                                {renderItem}
                            </Combobox.Popup>
                        </Combobox.Root>
                    </Grid.Item>

                    <Grid.Item $css={openCell}>
                        <Combobox.Root
                            placeholder="Select a font"
                            aria-label="Open field grouped"
                            defaultValue="Monospace"
                            defaultOpen
                        >
                            <Combobox.Trigger />
                            <Combobox.Popup>
                                <Combobox.InputGroup placeholder="Search" />
                                <Combobox.Group>
                                    <Combobox.GroupLabel>Font</Combobox.GroupLabel>
                                    {fonts.map(renderItem)}
                                </Combobox.Group>
                                <Combobox.Separator />
                                <Combobox.Group>
                                    <Combobox.GroupLabel>Language</Combobox.GroupLabel>
                                    {languages.slice(0, 2).map(renderItem)}
                                </Combobox.Group>
                            </Combobox.Popup>
                        </Combobox.Root>
                    </Grid.Item>

                    <Grid.Item $css={openCell}>
                        <Combobox.Root
                            placeholder="Items"
                            aria-label="Open item states"
                            defaultOpen
                        >
                            <Combobox.InputGroup />
                            <Combobox.Popup>
                                {fonts.map((font) => (
                                    <Combobox.Item
                                        key={font}
                                        value={font}
                                        disabled={font === 'Serif'}
                                    >
                                        <HomeOutlineIcon width="16" height="16" />
                                        {font}
                                    </Combobox.Item>
                                ))}
                            </Combobox.Popup>
                        </Combobox.Root>
                    </Grid.Item>
                </Grid.Root>

                <Grid.Root $css={{ gap: '150px' }} templateColumns="repeat(auto-fit, 240px)">
                    <Grid.Item $css={stack}>
                        {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                            <Combobox.Root
                                key={size}
                                size={size}
                                items={fonts}
                                placeholder="Placeholder"
                                aria-label={`Font ${size}`}
                            >
                                <Combobox.InputGroup />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                            <Combobox.Root
                                key={size}
                                size={size}
                                items={fonts}
                                defaultValue="Serif"
                                placeholder="Placeholder"
                                aria-label={`Selected font ${size}`}
                            >
                                <Combobox.InputGroup />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {['invalid', 'disabled', 'readOnly'].map((state) => (
                            <Combobox.Root
                                key={state}
                                items={fonts}
                                placeholder="Placeholder"
                                aria-label={`Font ${state}`}
                                {...{ [state]: true }}
                            >
                                <Combobox.InputGroup />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {['invalid', 'disabled', 'readOnly'].map((state) => (
                            <Combobox.Root
                                key={state}
                                items={fonts}
                                defaultValue="Monospace"
                                aria-label={`Selected font ${state}`}
                                {...{ [state]: true }}
                            >
                                <Combobox.InputGroup />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                            <Combobox.Root
                                key={size}
                                size={size}
                                items={fonts}
                                placeholder="Select a font"
                                aria-label={`Trigger ${size}`}
                            >
                                <Combobox.Trigger />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                            <Combobox.Root
                                key={size}
                                size={size}
                                items={fonts}
                                defaultValue="Serif"
                                placeholder="Select a font"
                                aria-label={`Selected trigger ${size}`}
                            >
                                <Combobox.Trigger />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {['invalid', 'disabled', 'readOnly'].map((state) => (
                            <Combobox.Root
                                key={state}
                                items={fonts}
                                placeholder="Select a font"
                                aria-label={`Trigger ${state}`}
                                {...{ [state]: true }}
                            >
                                <Combobox.Trigger />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>

                    <Grid.Item $css={stack}>
                        {['invalid', 'disabled', 'readOnly'].map((state) => (
                            <Combobox.Root
                                key={state}
                                items={fonts}
                                defaultValue="Monospace"
                                aria-label={`Selected trigger ${state}`}
                                {...{ [state]: true }}
                            >
                                <Combobox.Trigger />
                            </Combobox.Root>
                        ))}
                    </Grid.Item>
                </Grid.Root>
            </Box>
        );
    },
};
