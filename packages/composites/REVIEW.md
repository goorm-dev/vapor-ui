# Review instructions: @vapor-ui/composites

`packages/composites/` 아래 변경에 루트 `REVIEW.md`의 기준을 더한다. 세부 정책은 `packages/composites/CLAUDE.md`에 있다.

## Important로 내는 것

- `@vapor-ui/core` primitive의 Public API를 거치지 않고 DOM을 직접 재구현함
- `@vapor-ui/core`를 `peerDependencies`가 아닌 `dependencies`에 둠
- `asChild`·`as` 같은 폴리모픽 prop을 추가함
- 상태 prop이 제어/비제어 셋(`state` / `defaultState` / `onStateChange`) 중 일부만 있음
- 아이템 나열에 dot-notation 서브 컴포넌트 대신 `items` prop을 씀
- PR 설명이나 코드 주석에 근거 없이 `className`·`style` 오버라이드 prop을 추가함
- compound 서브 컴포넌트에 `Object.assign`을 씀 (`index.ts` + `index.parts.ts` 3파일 패턴이어야 함)
- 컴포넌트에 `forwardRef`가 없거나 `React.FC`·`defaultProps`를 씀

## Nit으로 내는 것

- 새 prop에 JSDoc이 없음 (Props Table 자동 생성에 쓰임)
- 논리 상태 boolean에 `is` 프리픽스가 없음 (`open` 대신 `isOpen`)
- 슬롯 prop 이름이 Figma 아나토미 이름과 다름
- 새 prop이 `variants` / `functional` / `slot` 중 둘 이상에 걸침
- 스토리 `title`이 `'Composites/<Name>'` 형태가 아님 (시각 회귀 대상에서 빠짐)
- `*.css.ts` 밖의 인라인 스타일, `vars` 대신 하드코딩한 토큰 값, Base UI 상태에 `when` 헬퍼 대신 CSS 의사 클래스를 씀

## 지적하지 않는 것

- Flat Component 설계 확정 전 `src/components/` 수정 금지는 작업 순서 규칙이므로 코드 리뷰에서는 지적하지 않는다.
