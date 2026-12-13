# Review instructions: @vapor-ui/composites

`packages/composites/` 아래 변경에 루트 `REVIEW.md`와 `packages/core/CLAUDE.md`의 코딩 규칙을 더한다. 각 규칙의 설명은 `packages/composites/CLAUDE.md`의 해당 절을 본다.

## Important로 내는 것

- core primitive의 Public API를 거치지 않고 DOM을 직접 재구현함 (§2).
- `@vapor-ui/core`를 `peerDependencies`가 아닌 `dependencies`에 둠 (§2).
- `asChild`·`as` 같은 폴리모픽 prop을 추가함 (§3).
- 상태 prop이 제어/비제어 셋(`state` / `defaultState` / `onStateChange`) 중 일부만 있음 (§3).
- 아이템 나열에 dot-notation 서브 컴포넌트 대신 `items` prop을 씀 (§3).
- 명시적 지시 없이 `className`·`style` 오버라이드 prop을 추가함 (§8).

## Nit으로 내는 것

- 새 prop에 JSDoc이 없음. Props Table 생성에 쓰인다 (§3).
- 논리 상태 boolean에 `is` 프리픽스가 없음: `open` 대신 `isOpen` (§3).
- 슬롯 prop 이름이 Figma 아나토미 이름과 다름 (§3).
- 새 prop이 `variants` / `functional` / `slot` 중 둘 이상에 걸침 (§4).
- 스토리 `title`이 `'Composites/<Name>'` 형태가 아님. 시각 회귀 대상에서 빠진다 (§7).

## 지적하지 않는 것

- Flat Component 설계 확정 전 `src/components/` 수정 금지(§8)는 작업 순서 규칙이다. 리뷰에서는 지적하지 않는다.
