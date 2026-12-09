import { createRef, useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { Field } from '~/components/field';
import { describeConformance } from '~/test-utils/describe-conformance';

import { Input } from './input';

describe('Input', () => {
    describeConformance(<Input aria-label="Name" />, () => ({
        refInstanceof: HTMLInputElement,
    }));

    it('should have no a11y violations inside a Field', async () => {
        const rendered = render(
            <Field.Root>
                <Field.Label htmlFor="name">Name</Field.Label>
                <Input id="name" />
            </Field.Root>,
        );

        expect(await axe(rendered.container)).toHaveNoViolations();
    });

    describe('legacy behavior kept from vapor-components Input', () => {
        it('should behave as a text input when no type is given', () => {
            render(<Input aria-label="Name" />);

            const input = screen.getByRole<HTMLInputElement>('textbox');
            expect(input.type).toBe('text');
        });

        it.each(['text', 'email', 'password', 'url', 'tel', 'search'] as const)(
            'should render type="%s" on the input',
            (type) => {
                render(<Input aria-label="Name" type={type} data-testid="input" />);

                expect(screen.getByTestId('input')).toHaveAttribute('type', type);
            },
        );

        it('should apply a different class for each size', () => {
            const sizes = ['sm', 'md', 'lg', 'xl'] as const;
            const classNames = sizes.map((size) => {
                const { unmount } = render(<Input aria-label="Name" size={size} />);
                const className = screen.getByRole('textbox').className;
                unmount();

                return className;
            });

            expect(new Set(classNames).size).toBe(sizes.length);
        });

        it('should render maxLength as the native maxlength attribute', () => {
            render(<Input aria-label="Name" maxLength={10} />);

            expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '10');
        });

        it('should render aria-invalid and data-invalid when invalid', () => {
            const { rerender } = render(<Input aria-label="Name" invalid />);
            const input = screen.getByRole('textbox');

            expect(input).toHaveAttribute('aria-invalid', 'true');
            expect(input).toHaveAttribute('data-invalid');

            rerender(<Input aria-label="Name" />);
            expect(input).not.toHaveAttribute('aria-invalid');
            expect(input).not.toHaveAttribute('data-invalid');
        });

        it('should forward the ref to the input element', () => {
            const ref = createRef<HTMLInputElement>();
            render(<Input aria-label="Name" ref={ref} />);

            expect(ref.current).toBe(screen.getByRole('textbox'));
        });

        it('should render disabled and data-disabled when disabled', () => {
            render(<Input aria-label="Name" disabled />);
            const input = screen.getByRole('textbox');

            expect(input).toBeDisabled();
            expect(input).toHaveAttribute('data-disabled');
        });

        it('should pass other props through to the input element', () => {
            render(<Input aria-label="Name" id="name" name="user" placeholder="Your name" />);
            const input = screen.getByRole('textbox');

            expect(input).toHaveAttribute('id', 'name');
            expect(input).toHaveAttribute('name', 'user');
            expect(input).toHaveAttribute('placeholder', 'Your name');
        });
    });

    describe('type="file"', () => {
        it('should give the selected files to onChange through event.target.files', async () => {
            const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });
            const handleChange = vi.fn((event: React.ChangeEvent<HTMLInputElement>) => [
                ...(event.target.files ?? []),
            ]);
            render(<Input type="file" data-testid="input" onChange={handleChange} />);

            await userEvent.upload(screen.getByTestId('input'), file);

            expect(handleChange).toHaveBeenCalledTimes(1);
            expect(handleChange.mock.results[0]?.value).toEqual([file]);
        });

        it('should give onValueChange a string, not the file', async () => {
            const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });
            const handleValueChange = vi.fn();
            render(<Input type="file" data-testid="input" onValueChange={handleValueChange} />);

            await userEvent.upload(screen.getByTestId('input'), file);

            expect(handleValueChange).toHaveBeenCalledWith(expect.any(String), expect.anything());
        });
    });

    describe('native value contract', () => {
        it('should start from defaultValue when uncontrolled', async () => {
            render(<Input aria-label="Name" defaultValue="a" />);
            const input = screen.getByRole('textbox');

            await userEvent.type(input, 'b');

            expect(input).toHaveValue('ab');
        });

        it('should follow value and onChange when controlled', async () => {
            const Controlled = () => {
                const [value, setValue] = useState('');

                return (
                    <Input
                        aria-label="Name"
                        value={value}
                        onChange={(event) => setValue(event.target.value.toUpperCase())}
                    />
                );
            };
            render(<Controlled />);
            const input = screen.getByRole('textbox');

            await userEvent.type(input, 'ab');

            expect(input).toHaveValue('AB');
        });
    });

    it('should mark the Field as required when required', () => {
        render(
            <Field.Root>
                <Field.Label htmlFor="name">
                    Name <Field.RequiredSymbol data-testid="symbol" />
                </Field.Label>
                <Input id="name" required />
            </Field.Root>,
        );

        expect(screen.getByTestId('symbol')).toBeInTheDocument();
    });
});
