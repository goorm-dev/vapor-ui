import tsParser from '@typescript-eslint/parser';
import { RuleTester } from 'eslint';
import { readFileSync } from 'node:fs';
import { describe } from 'vitest';

import { noDeprecatedStylePropsRule } from './no-deprecated-style-props';

const ruleTester = new RuleTester({
    languageOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
        parserOptions: {
            ecmaFeatures: {
                jsx: true,
            },
        },
    },
});

const styleProp = (prop: string) => ({ messageId: 'deprecatedStyleProp', data: { prop } });
const colorProp = { messageId: 'deprecatedColorProp' };

const coreTypes = readFileSync(
    new URL('../../../core/src/utils/types.ts', import.meta.url),
    'utf8',
);
const coreDeprecatedProps = Array.from(
    coreTypes
        .slice(coreTypes.indexOf('interface DeprecatedSprinkles'))
        .split(/^}/m)[0]
        .matchAll(/^\s{4}(\w+)\?:/gm),
    ([, prop]) => prop,
);

describe('no-deprecated-style-props-rule', () => {
    ruleTester.run('no-deprecated-style-props', noDeprecatedStylePropsRule, {
        valid: [
            {
                code: `import { Box } from '@vapor-ui/core'; <Box $css={{ padding: '$100' }} />;`,
            },
            {
                code: `import { Button } from '@vapor-ui/core'; <Button size="md" variant="fill">확인</Button>;`,
            },
            {
                code: `import { Box } from 'other-ui'; <Box padding="8px" />;`,
            },
            {
                code: `import { Box } from '@vapor-ui/core-extras'; <Box padding="8px" />;`,
            },
            {
                code: `<Box padding="8px" />;`,
            },
            {
                code: `import { Box } from '@vapor-ui/core'; const Card = () => null; <Card padding="8px" />;`,
            },
            {
                code: `import { Box } from '@vapor-ui/core'; <Box {...styleProps} />;`,
            },
            {
                code: `import { Button } from '@vapor-ui/core'; <Button colorPalette="primary" />;`,
            },
            {
                code: `<div padding="8px" color="red" />;`,
            },
            {
                code: `import { Box } from '@vapor-ui/core'; <Box id="a" data-width="1" />;`,
            },
            {
                code: `import * as Other from 'other-ui'; <Other.Box padding="8px" />;`,
            },
            {
                code: `import { Box } from '@vapor-ui/core'; function Demo({ Box }) { return <Box padding="8px" />; }`,
            },
            {
                code: `import * as V from '@vapor-ui/core'; function Demo({ V }) { return <V.Box padding="8px" />; }`,
            },
        ],
        invalid: [
            {
                code: `const Demo = () => <Box padding="$100" />; import { Box } from '@vapor-ui/core';`,
                errors: [styleProp('padding')],
            },
            {
                code: `import { Box } from '@vapor-ui/core'; <Box padding="$100" />;`,
                errors: [styleProp('padding')],
            },
            {
                code: `import { Box as Layout } from '@vapor-ui/core'; <Layout gap="$100" />;`,
                errors: [styleProp('gap')],
            },
            {
                code: `import { Box } from '@vapor-ui/core/box'; <Box display="flex" />;`,
                errors: [styleProp('display')],
            },
            {
                code: `import Box from '@vapor-ui/core/box'; <Box margin="$100" />;`,
                errors: [styleProp('margin')],
            },
            {
                code: `import * as V from '@vapor-ui/core'; <V.Box width="100%" />;`,
                errors: [styleProp('width')],
            },
            {
                code: `import * as V from '@vapor-ui/core/box'; <V.Box height="100%" />;`,
                errors: [styleProp('height')],
            },
            {
                code: `import { Dialog } from '@vapor-ui/core'; <Dialog.Popup padding="$300" />;`,
                errors: [styleProp('padding')],
            },
            {
                code: `import * as V from '@vapor-ui/core'; <V.Avatar.Root width="40px" />;`,
                errors: [styleProp('width')],
            },
            {
                code: `import { Box } from '@vapor-ui/core'; <Box padding="$100" gap="$050" paddingX="$200" $css={{ margin: 0 }} />;`,
                errors: [styleProp('padding'), styleProp('gap'), styleProp('paddingX')],
            },
            {
                code: `import { Box } from '@vapor-ui/core'; <Box overflow={hidden ? 'hidden' : 'auto'} />;`,
                errors: [styleProp('overflow')],
            },
            {
                code: `import { Button } from '@vapor-ui/core'; <Button color="primary" />;`,
                errors: [colorProp],
            },
            {
                code: `import { IconButton } from '@vapor-ui/core'; <IconButton color="primary" aria-label="닫기" />;`,
                errors: [colorProp],
            },
            {
                code: `import { Badge } from '@vapor-ui/core'; <Badge color="success" />;`,
                errors: [colorProp],
            },
            {
                code: `import { Callout } from '@vapor-ui/core'; <Callout.Root color="danger" />;`,
                errors: [colorProp],
            },
            {
                code: `import * as V from '@vapor-ui/core'; <V.Callout.Root color="danger" />;`,
                errors: [colorProp],
            },
            {
                code: `import { Button as Btn } from '@vapor-ui/core'; <Btn color="primary" />;`,
                errors: [colorProp],
            },
            {
                code: `import * as V from '@vapor-ui/core'; <V.Button color="primary" />;`,
                errors: [colorProp],
            },
            {
                code: `import IconButton from '@vapor-ui/core/icon-button'; <IconButton color="primary" />;`,
                errors: [colorProp],
            },
            {
                code: `import { Box } from '@vapor-ui/core'; <Box color="$fg-normal-100" />;`,
                errors: [styleProp('color')],
            },
            {
                code: `import { Callout } from '@vapor-ui/core'; <Callout.Icon color="red" />;`,
                errors: [styleProp('color')],
            },
            {
                code: `import { Spinner } from '@vapor-ui/core'; <Spinner color="red" />;`,
                errors: [styleProp('color')],
            },
            {
                code: `import { Button } from '@vapor-ui/core'; <Button padding="$100" />;`,
                errors: [styleProp('padding')],
            },
            {
                code: `import { Box } from '@vapor-ui/core';\n<Box padding="$100" />;`,
                errors: [
                    {
                        message:
                            "'padding' prop은 deprecated입니다. `$css={{ padding: ... }}`를 사용하세요.",
                        type: 'JSXAttribute',
                        line: 2,
                    },
                ],
            },
            {
                code: `import { Button } from '@vapor-ui/core';\n<Button color="primary" />;`,
                errors: [
                    {
                        message:
                            "'color' prop은 deprecated입니다. 텍스트 색상은 `$css={{ color: '$fg-...' }}`를, 테마 색상은 `colorPalette` prop을 사용하세요.",
                    },
                ],
            },
            ...coreDeprecatedProps.map((prop) => ({
                code: `import { Box } from '@vapor-ui/core'; <Box ${prop}="x" />;`,
                errors: [styleProp(prop)],
            })),
        ],
    });

    new RuleTester({
        languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    }).run('no-deprecated-style-props (typescript)', noDeprecatedStylePropsRule, {
        valid: [
            {
                code: `import Box = require('@vapor-ui/core'); <Box padding="8px" />;`,
            },
            {
                code: `import * as V from '@vapor-ui/core'; import Box = V.Box; <Box padding="8px" />;`,
            },
        ],
        invalid: [
            {
                code: `import { Box } from '@vapor-ui/core'; function Demo() { type Box = string; return <Box padding="8px" />; }`,
                errors: [styleProp('padding')],
            },
            {
                code: `import { Box } from '@vapor-ui/core'; function Demo<Box>() { return <Box padding="8px" />; }`,
                errors: [styleProp('padding')],
            },
            {
                code: `type Box = string; import { Box } from '@vapor-ui/core'; <Box padding="8px" />;`,
                errors: [styleProp('padding')],
            },
            {
                code: `interface Box {} import { Box } from '@vapor-ui/core'; <Box padding="8px" />;`,
                errors: [styleProp('padding')],
            },
        ],
    });
});
