import { RuleTester } from 'eslint';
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

describe('no-deprecated-style-props-rule', () => {
    ruleTester.run('no-deprecated-style-props', noDeprecatedStylePropsRule, {
        valid: [
            // $css 사용
            {
                code: `import { Box } from '@vapor-ui/core'; <Box $css={{ padding: '$100' }} />;`,
            },
            // Vapor 컴포넌트지만 flat style prop 없음
            {
                code: `import { Button } from '@vapor-ui/core'; <Button size="md" variant="fill">확인</Button>;`,
            },
            // 다른 라이브러리의 컴포넌트
            {
                code: `import { Box } from 'other-ui'; <Box padding="8px" />;`,
            },
            {
                code: `import { Box } from '@vapor-ui/core-extras'; <Box padding="8px" />;`,
            },
            // import 없는 컴포넌트
            {
                code: `<Box padding="8px" />;`,
            },
            // 로컬 컴포넌트가 이름만 같은 경우
            {
                code: `import { Box } from '@vapor-ui/core'; const Card = () => null; <Card padding="8px" />;`,
            },
            // spread attribute는 검사 불가
            {
                code: `import { Box } from '@vapor-ui/core'; <Box {...styleProps} />;`,
            },
            // colorPalette는 deprecated 대상이 아님
            {
                code: `import { Button } from '@vapor-ui/core'; <Button colorPalette="primary" />;`,
            },
            // DOM 요소
            {
                code: `<div padding="8px" color="red" />;`,
            },
            // deprecated 목록에 없는 prop
            {
                code: `import { Box } from '@vapor-ui/core'; <Box id="a" data-width="1" />;`,
            },
            // namespace 이름이 Vapor가 아닌 경우
            {
                code: `import * as Other from 'other-ui'; <Other.Box padding="8px" />;`,
            },
        ],
        invalid: [
            // named import
            {
                code: `import { Box } from '@vapor-ui/core'; <Box padding="$100" />;`,
                errors: [styleProp('padding')],
            },
            // alias
            {
                code: `import { Box as Layout } from '@vapor-ui/core'; <Layout gap="$100" />;`,
                errors: [styleProp('gap')],
            },
            // 서브 경로 import
            {
                code: `import { Box } from '@vapor-ui/core/box'; <Box display="flex" />;`,
                errors: [styleProp('display')],
            },
            // 서브 경로 default import
            {
                code: `import Box from '@vapor-ui/core/box'; <Box margin="$100" />;`,
                errors: [styleProp('margin')],
            },
            // namespace import
            {
                code: `import * as V from '@vapor-ui/core'; <V.Box width="100%" />;`,
                errors: [styleProp('width')],
            },
            // 서브 경로 namespace import
            {
                code: `import * as V from '@vapor-ui/core/box'; <V.Box height="100%" />;`,
                errors: [styleProp('height')],
            },
            // compound 컴포넌트
            {
                code: `import { Dialog } from '@vapor-ui/core'; <Dialog.Popup padding="$300" />;`,
                errors: [styleProp('padding')],
            },
            // namespace + 3단계 compound
            {
                code: `import * as V from '@vapor-ui/core'; <V.Avatar.Root width="40px" />;`,
                errors: [styleProp('width')],
            },
            // 여러 prop은 prop마다 하나씩 보고
            {
                code: `import { Box } from '@vapor-ui/core'; <Box padding="$100" gap="$050" paddingX="$200" $css={{ margin: 0 }} />;`,
                errors: [styleProp('padding'), styleProp('gap'), styleProp('paddingX')],
            },
            // 표현식 값이어도 prop 이름으로 판별
            {
                code: `import { Box } from '@vapor-ui/core'; <Box overflow={hidden ? 'hidden' : 'auto'} />;`,
                errors: [styleProp('overflow')],
            },
            // 테마 색상 prop이 있는 컴포넌트의 color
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
            // 테마 색상 prop이 없는 컴포넌트의 color는 일반 메시지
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
            // Button이어도 color 외의 prop은 일반 메시지
            {
                code: `import { Button } from '@vapor-ui/core'; <Button padding="$100" />;`,
                errors: [styleProp('padding')],
            },
            // 렌더링된 메시지 전체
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
        ],
    });
});
