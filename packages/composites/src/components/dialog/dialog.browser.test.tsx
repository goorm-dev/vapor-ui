import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import { Dialog } from '.';

const renderDialog = () =>
    render(
        <Dialog.Root
            title="Edit profile"
            description="Review the details before saving."
            ariaLabels={{ close: 'Close dialog' }}
            trigger={<button>Open</button>}
            assistive={<Dialog.Assistive>Back</Dialog.Assistive>}
            action={<Dialog.Action>Save</Dialog.Action>}
        />,
    );

describe('Dialog', () => {
    it('moves focus into the dialog on open and back to the trigger on Escape', async () => {
        await renderDialog();
        const trigger = page.getByRole('button', { name: 'Open' });

        await trigger.click();
        const dialog = page.getByRole('dialog');
        await expect.element(dialog).toBeVisible();
        await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);

        await userEvent.keyboard('{Escape}');
        await expect.poll(() => dialog.query()).toBeNull();
        await expect.poll(() => document.activeElement).toBe(trigger.element());
    });
});
