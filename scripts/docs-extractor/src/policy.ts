/**
 * The extraction policy (README "Extraction Policy"): which props a component
 * documents, how their types read, and in what order they appear.
 *
 * Pure: it takes what read/ found in the source and returns the JSON shape, so
 * every rule can be tested with plain data.
 */
import {
    type ComponentDoc,
    type ParsedComponent,
    type ParsedProp,
    type ParsedTypeMember,
    type PropDoc,
    type PropSource,
    joinTypeMembers,
} from '#model';

// ──────────────────────────────────────────────────────────────
// Props: which ones are documented
// ──────────────────────────────────────────────────────────────

/** HTML attributes that are documented even though they come from React/DOM types. */
const DOCUMENTED_HTML_PROPS = new Set(['className', 'style']);

const DEPRECATED_CSS_PROPS = new Set([
    '$css',
    'position',
    'display',
    'alignItems',
    'justifyContent',
    'flexDirection',
    'gap',
    'alignContent',
    'padding',
    'paddingTop',
    'paddingBottom',
    'paddingLeft',
    'paddingRight',
    'paddingX',
    'paddingY',
    'margin',
    'marginTop',
    'marginBottom',
    'marginLeft',
    'marginRight',
    'marginX',
    'marginY',
    'width',
    'height',
    'minWidth',
    'minHeight',
    'maxWidth',
    'maxHeight',
    'border',
    'borderColor',
    'borderRadius',
    'backgroundColor',
    'color',
    'opacity',
    'pointerEvents',
    'overflow',
    'textAlign',
]);

export interface PolicyOptions {
    onlyUnderPath?: string;
}

function isLocallyDeclared(prop: ParsedProp, onlyUnderPath: string): boolean {
    const normalized = onlyUnderPath.replace(/\\/g, '/').replace(/\/+$/, '') + '/';
    return prop.declarationPaths.some((filePath) =>
        filePath.replace(/\\/g, '/').startsWith(normalized),
    );
}

function isDocumented(prop: ParsedProp, options: PolicyOptions): boolean {
    const { name, source } = prop;

    if (options.onlyUnderPath && !isLocallyDeclared(prop, options.onlyUnderPath)) return false;
    if (DOCUMENTED_HTML_PROPS.has(name)) return true;
    if (prop.isIgnored) return false;
    // aria-* is kept when Base UI declares it or the reader confirmed a vapor-owned declaration (`ownsAria`); a symbol with no declaration also classifies as 'project', so source alone is not proof.
    if (source !== 'base-ui' && name.startsWith('data-')) return false;
    if (source !== 'base-ui' && !prop.ownsAria && name.startsWith('aria-')) return false;
    if (!prop.ownsAria && (source === 'react' || source === 'dom' || source === 'external'))
        return false;
    if (source === 'sprinkles' || DEPRECATED_CSS_PROPS.has(name)) return false;
    return true;
}

// ──────────────────────────────────────────────────────────────
// Types: how a type reads
// ──────────────────────────────────────────────────────────────

/** `"sm"` reads `sm`, functions read one `function`, `undefined` is left out. */
function summarizeType(members: ParsedTypeMember[]): string[] {
    const summary = members.flatMap((member) => {
        switch (member.kind) {
            case 'undefined':
                return [];
            case 'function':
                return ['function'];
            case 'string-literal':
                return [member.text.slice(1, -1)];
            default:
                return [member.text];
        }
    });

    return [...new Set(summary)];
}

// ──────────────────────────────────────────────────────────────
// Order: which props come first
// ──────────────────────────────────────────────────────────────

type PropCategory = 'required' | 'variants' | 'state' | 'custom' | 'base-ui' | 'composition';

const CATEGORY_ORDER: Record<PropCategory, number> = {
    required: 0,
    variants: 1,
    state: 2,
    custom: 3,
    'base-ui': 4,
    composition: 5,
};

const STATE_PROP_PATTERNS = [
    /^value$/,
    /^defaultValue$/,
    /^onChange$/,
    /^on[A-Z].*Change$/,
    /^(open|checked|selected|expanded|pressed|active)$/,
    /^default(Open|Checked|Selected|Expanded|Pressed|Active)$/,
];

const COMPOSITION_PROPS = new Set(['asChild', 'render']);

function isStateProp(name: string): boolean {
    return STATE_PROP_PATTERNS.some((pattern) => pattern.test(name));
}

function isCompositionProp(name: string): boolean {
    return COMPOSITION_PROPS.has(name);
}

function categorizeProp(name: string, required: boolean, source: PropSource): PropCategory {
    if (required) return 'required';
    if (isCompositionProp(name)) return 'composition';
    if (source === 'variants') return 'variants';
    if (isStateProp(name)) return 'state';
    if (source === 'base-ui') return 'base-ui';
    return 'custom';
}

// ──────────────────────────────────────────────────────────────
// policy()
// ──────────────────────────────────────────────────────────────

function toPropDoc(prop: ParsedProp): PropDoc {
    return {
        name: prop.name,
        type: summarizeType(prop.typeMembers),
        detailedType: joinTypeMembers(prop.typeMembers),
        required: !prop.isOptional,
        ...(prop.description !== undefined && { description: prop.description }),
        ...(prop.defaultValue !== undefined && { defaultValue: prop.defaultValue }),
    };
}

function categoryOrder(prop: ParsedProp): number {
    return CATEGORY_ORDER[categorizeProp(prop.name, !prop.isOptional, prop.source)];
}

/** Only the type refs a documented prop uses: a dropped prop's types are not on the page. */
function pickTypeRefs(
    definitions: Record<string, string>,
    props: ParsedProp[],
): Record<string, string> | undefined {
    const used = new Set(props.flatMap((prop) => prop.typeRefs));
    const refs = Object.entries(definitions).filter(([name]) => used.has(name));

    return refs.length > 0 ? Object.fromEntries(refs) : undefined;
}

export function policy(components: ParsedComponent[], options: PolicyOptions = {}): ComponentDoc[] {
    return components.map((component) => {
        const documented = component.props
            .filter((prop) => isDocumented(prop, options))
            .sort((a, b) => categoryOrder(a) - categoryOrder(b) || a.name.localeCompare(b.name));
        const typeRefs = pickTypeRefs(component.typeRefs ?? {}, documented);

        return {
            name: component.name,
            ...(component.description !== undefined && { description: component.description }),
            props: documented.map(toPropDoc),
            ...(typeRefs && { typeRefs }),
        };
    });
}
