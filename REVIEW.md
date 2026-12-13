# Review instructions

이 파일은 무엇을 지적하고 어떤 심각도로 낼지만 정한다. 프로젝트 설명과 코딩 규칙은 `CLAUDE.md`에 있다. 하위 폴더의 `REVIEW.md`는 이 기준에 검사를 더한다.

## Important의 기준

머지 전에 고쳐야 하는 문제만 Important로 낸다.

- 동작이 틀린 로직, 런타임 에러, 타입 단언으로 가린 실제 타입 오류
- 배포 패키지(`packages/*`)의 공개 API를 깨는 변경: export 삭제, prop 이름·타입 변경, 기본값 변경
- 접근성 회귀: 키보드로 조작할 수 없게 됨, 접근 가능한 이름이 사라짐, 잘못된 ARIA role·속성
  - 이름 중복·모호함처럼 WCAG A/AA 위반이 명확하지 않은 접근성 문제는 Nit이다. 단 `packages/*` 컴포넌트가 만들어 내고 소비자가 바꿀 수 없는 경우는 Important다.
- 배포 패키지의 `src`를 바꿨는데 diff에 `.changeset/*.md`가 없음 (테스트·스토리·문서 주석만 바꾼 경우는 제외)

이름, 구조, 리팩터 제안은 최대 Nit이다.

## 경계 입력 테스트

문자열 파싱·정규식·슬라이스·포맷팅 유틸을 추가하거나 바꿨는데 경계 입력(빈 값, 최대 길이와 그 초과, 구분자·비ASCII 문자가 든 값) 유닛 테스트가 없으면 Nit으로 지적한다.

## Nit 개수 제한

Nit은 리뷰 하나에 최대 5개까지만 낸다. 고르기 어려우면 사용자에게 보이는 영향이 큰 것부터 낸다.

## 지적하지 않는 것

- CI가 이미 막는 것: ESLint, TypeScript 타입 오류, Prettier 포맷, Vitest 실패, Storybook 시각 회귀
- `pnpm-lock.yaml`, `CHANGELOG.md`
- 생성 파일: `packages/icons/src/**`(Figma 동기화), `apps/website/content/docs/**/api/**/*.json`
- 이 PR이 건드리지 않은 줄의 기존 문제
- 근거 없는 추측: 동작에 관한 지적은 diff 안의 줄을 근거로 든다. 이름만 보고 추론하지 않는다.
