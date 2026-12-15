# Review instructions: @vapor-ui/core

`packages/core/` 아래 변경에 루트 `REVIEW.md`의 기준을 더한다. 세부 구현 배경은 `packages/core/CLAUDE.md`에 있다.

## Important로 내는 것

- compound 컴포넌트 namespace를 `Object.assign`으로 만듦 (`index.ts` + `index.parts.ts` 3파일 패턴을 써야 RSC `'use client'` 경계가 유지됨)
- 컴포넌트에 `forwardRef`가 없음, 또는 `React.FC`·`defaultProps`를 씀
- 합성에 `asChild`를 씀 (Base UI `render` prop을 써야 함)
- 새 공개 컴포넌트·part에 `describeConformance` 호출이 없음
- 새 공개 컴포넌트에 `vitest-axe` 접근성 검사가 없음
- 인터랙션 상태(`hovered`, `focused`, `pressed`)나 콘텐츠 제어 boolean(`hasLeadingIcon`, `hasAvatar`, `showBadge` 등)을 React prop으로 노출함
- 논리 상태에 비표준 이름(`checked` 대신 `selected` 등)을 쓰거나, 복합 상태 표시 우선순위가 `disabled > readOnly > invalid`와 다름
- 표준 `aria-*` 대신 임의 prop을 만들거나, 자식에 무조건 `aria-hidden`을 주입해 접근 가능한 이름을 없애거나, 필수 접근성 속성을 `eslint-plugin-vapor` 규칙 대신 TypeScript 필수 prop으로 강제함
- `resolveStyles(props)` 또는 `createSplitProps<Variants>()`를 거치지 않아 variant·`$css` prop이 DOM에 그대로 전달됨
- Base UI 파트를 감싸면서 함수형 `className`·`style`·`render` 콜백을 `useRenderElement`로 조기 해석해 Base 상태(`checked`, `disabled` 등)가 `undefined`로 빠짐 (`adaptStatefulCallbacks`를 써야 함)

## Nit으로 내는 것

- `*.css.ts` 밖의 인라인 스타일이나 CSS module 사용
- `vars` 디자인 토큰 대신 하드코딩한 색·간격·반경 값 (1px 테두리 두께는 예외), 근거 주석 없는 `primitive/color-*` 또는 `box-shadow-sm` 사용
- 글자 스타일에 `typography({ style })` recipe 대신 `fontSize`·`fontWeight` 등을 직접 쓰거나 `typographyVariants`를 스프레드함
- hover·active·focus 효과·포커스 링을 `interaction()` 믹스인 대신 컴포넌트에 직접 그림
- 논리 상태 전환 시 색 외에 글자 굵기·크기를 바꿔 레이아웃이 밀림
- 테두리를 레이아웃 크기에 포함되는 `border`로 그려 `outline ↔ fill`·상태 전환 시 너비/높이가 변함 (`inset box-shadow` 등 크기 비영향 방식이어야 함)
- 다른 UI를 담는 면(`canvas-*`)과 컴포넌트 자체 면(`background-*`)을 혼용함
- Base UI 데이터 속성 상태에 `when` 헬퍼 대신 `:disabled` 같은 CSS 의사 클래스를 씀
- `createVar` 분리 대신 N×M `compoundVariants`로 팔레트·variant 색을 조합하거나, 공개 컴포넌트 토큰(`createGlobalVar`)이 `--vapor-{type}-[component]-[part]-{property}-[specialty]-[variant]-[modifier]-[scale]` 문법을 어김
- 시각 옵션 표준 어휘(`size`: `sm|md|lg|xl`, `colorPalette`: `primary|secondary|success|warning|danger|contrast|hint`, `shape`: `square|circle|pill|rounded`, `variant`: `fill|outline|ghost|line`, `align`, `side`, `orientation`) 밖 임의 값을 추가하거나, 축 하나에 두 개념을 섞거나, HTML 예약 속성(`type` 등)과 충돌하는 이름을 씀
- deprecated flat prop(`padding`, `margin` 등)을 새로 씀 (`$css` prop을 써야 함)
- `~/` 별칭 대신 `src/`를 가리키는 긴 상대 경로 import
- 지연 동작(tooltip, animation) 테스트에 `vi.useFakeTimers()`가 없음

## 지적하지 않는 것

- `input-group`, `radio` 등 기존 컴포넌트의 axe 검사 누락 (백로그로 관리하므로 이 PR이 해당 테스트 파일을 새로 만들 때만 지적)
- `*.stories.tsx`의 스토리 내용과 이름 (단 `TestBed` 스토리 삭제는 시각 회귀 기준을 없애므로 Nit으로 지적)
