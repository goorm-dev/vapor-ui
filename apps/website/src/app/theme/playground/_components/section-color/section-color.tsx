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
        } catch {
            // Fixed id: picker drags fire this per move, so update one toast instead of stacking.
            // shortcut: copy assumes the grey-hue error, the only one a picker HEX can trigger; branch on the error once the engine throws others here.
            appToastManager.add({
                id: 'primary-color-error',
                title: '채도가 더 높은 색을 선택해 주세요.',
                description:
                    '회색에 가까운 색으로는 Primary Color 팔레트를 만들 수 없어 이전 색을 유지합니다.',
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
