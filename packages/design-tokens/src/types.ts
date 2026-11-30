export type DtcgDimensionValue =
    | string
    | number
    | {
          value: number;
          unit: string;
      };

export interface DtcgColorValue {
    colorSpace: 'oklch' | 'srgb' | 'display-p3' | 'rec2020';
    components: number[];
    alpha?: number;
}

export interface DtcgShadowValue {
    offsetX: DtcgDimensionValue;
    offsetY: DtcgDimensionValue;
    blur: DtcgDimensionValue;
    spread: DtcgDimensionValue;
    color: string | DtcgColorValue;
}

export type DtcgValue =
    | string
    | number
    | string[]
    | DtcgColorValue
    | DtcgDimensionValue
    | DtcgShadowValue
    | DtcgShadowValue[];

export interface DtcgLeaf {
    $value: DtcgValue;
    $type?: string;
    $description?: string;
    $extensions?: Record<string, unknown>;
}

export interface DtcgGroup {
    $type?: string;
    $description?: string;
    $extensions?: Record<string, unknown>;
    [key: string]: DtcgLeaf | DtcgGroup | string | undefined | Record<string, unknown>;
}

export type DtcgFile = {
    $schema?: string;
    [topKey: string]: DtcgGroup | string | undefined;
};

export interface Raws {
    primitiveColorLight: DtcgFile;
    primitiveColorDark: DtcgFile;
    semanticColorLight: DtcgFile;
    semanticColorDark: DtcgFile;
    borderRadius: DtcgFile;
    dimension: DtcgFile;
    space: DtcgFile;
    typography: DtcgFile;
    textStyle: DtcgFile;
    shadow: DtcgFile;
}

export interface EmittedJs {
    code: string;
    types: string;
}
