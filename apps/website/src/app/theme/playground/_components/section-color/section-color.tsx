'use client';

import { useState } from 'react';

import type { ColorThemeConfig } from '@vapor-ui/css-generator';

import { appToastManager } from '~/providers';
import { useCustomTheme } from '~/providers/theme';

import { ColorPicker } from '../color-picker';
import { PanelSectionWrapper } from '../panel-section-wrapper';

/* -------------------------------------------------------------------------------------------------
 * ColorPickerSection - Sub Component
 * -----------------------------------------------------------------------------------------------*/
interface ColorPickerSectionProps {
    defaultValue: string;
    onColorChange: (color: string) => void;
}

const ColorPickerSection = ({ defaultValue, onColorChange }: ColorPickerSectionProps) => {
    return (
        <ColorPicker.Root
            width="100%"
            defaultValue={defaultValue}
            onSaturationChange={onColorChange}
            onHueChange={onColorChange}
        >
            <ColorPicker.Saturation height={150} />
            <ColorPicker.Hue />
            <ColorPicker.Input onColorChange={onColorChange} />
        </ColorPicker.Root>
    );
};

/* -------------------------------------------------------------------------------------------------
 * SectionColor - Main Component
 * -----------------------------------------------------------------------------------------------*/
const SectionColor = () => {
    const { currentConfig, applyColors } = useCustomTheme();
    const [primaryColor, setPrimaryColor] = useState(
        currentConfig.colors?.primary.hexcode ?? '#2a72e5',
    );

    const handlePrimaryColorChange = (color: string) => {
        setPrimaryColor(color);

        const colorConfig: ColorThemeConfig = {
            primary: {
                name: 'primary',
                hexcode: color,
            },
        };

        try {
            applyColors(colorConfig);
        } catch (error) {
            // Fixed id: picker drags fire this per move, so update one toast instead of stacking.
            appToastManager.add({
                id: 'primary-color-error',
                title: '이 색은 primary로 쓸 수 없어요',
                description: error instanceof Error ? error.message : String(error),
                colorPalette: 'danger',
                priority: 'high',
            });
        }
    };

    return (
        <PanelSectionWrapper.Root>
            <PanelSectionWrapper.Title>Color</PanelSectionWrapper.Title>

            <PanelSectionWrapper.SubTitle>Primary Color</PanelSectionWrapper.SubTitle>
            <PanelSectionWrapper.Contents>
                <ColorPickerSection
                    defaultValue={primaryColor}
                    onColorChange={handlePrimaryColorChange}
                />
            </PanelSectionWrapper.Contents>
        </PanelSectionWrapper.Root>
    );
};

export { SectionColor };
