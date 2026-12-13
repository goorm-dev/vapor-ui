# Review instructions: @vapor-ui/core

`packages/core/` 아래 변경에 루트 `REVIEW.md`의 기준을 더한다. 각 규칙의 설명은 `packages/core/CLAUDE.md`의 해당 절을 본다.

## Important로 내는 것

- compound 컴포넌트 namespace를 `Object.assign`으로 만듦. `index.ts` + `index.parts.ts` 3파일 패턴이어야 한다 (Standalone vs Compound).
- 컴포넌트에 `forwardRef`가 없음, 또는 `React.FC`·`defaultProps`를 씀 (Props Typing).
- 합성에 `asChild`를 씀. Base UI `render` prop을 써야 한다 (Composition Pattern).
- 새 공개 컴포넌트·part에 `describeConformance` 호출이 없음 (Testing).
- 새 공개 컴포넌트에 `vitest-axe` 접근성 검사가 없음 (Testing).

## Nit으로 내는 것

- `*.css.ts` 밖의 인라인 스타일이나 CSS module (Styling)
- `vars` 대신 하드코딩한 색·간격·반경 값 (Design tokens)
- Base UI 상태에 `when` 헬퍼 대신 `:disabled` 같은 CSS 의사 클래스를 씀 (State selectors)
- deprecated flat prop(`padding`, `margin` 등)을 새로 씀. `$css`를 써야 한다 (`$css` prop).
- `~/` 대신 `src/`를 가리키는 긴 상대 경로 import (Path Aliases)
- 지연 동작(tooltip, animation) 테스트에 `vi.useFakeTimers()`가 없음

## 지적하지 않는 것

- `input-group`, `radio` 등 기존 컴포넌트의 axe 검사 누락. 백로그로 관리한다. 이 PR이 해당 테스트 파일을 새로 만들 때만 지적한다.
- `*.stories.tsx`의 스토리 내용과 이름. 단, `TestBed` 스토리 삭제는 시각 회귀 기준을 없애므로 Nit으로 낸다.
