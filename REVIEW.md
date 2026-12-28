# Review instructions

이 파일은 무엇을 지적하고 어떤 심각도로 낼지만 정한다. 프로젝트 설명과 코딩 규칙은 `CLAUDE.md`에 있다. 하위 폴더의 `REVIEW.md`는 이 기준에 패키지별 검사를 더한다.

## Important의 기준

머지 전에 고쳐야 하는 문제만 Important로 낸다.

- 동작이 틀린 로직, 런타임 에러, 타입 단언으로 가린 실제 타입 오류
- 배포 패키지(`packages/*`)의 공개 API를 깨는 변경: export 삭제, prop 이름·타입 변경, 기본값 변경
- 접근성 회귀: 키보드로 조작할 수 없게 되거나 클릭 핸들러가 있는 비대화형 요소(WCAG 2.1.1), 아이콘 전용 버튼·링크 등 접근 가능한 이름이 사라짐(4.1.2), 잘못되거나 중복된 ARIA role·속성 또는 라벨 없는 폼 컨트롤(1.3.1, 4.1.2)
    - 반복 렌더링(`map`) 안의 이름 중복·모호함처럼 WCAG A/AA 위반이 명확하지 않은 접근성 문제는 Nit이다. 단 `packages/*` 컴포넌트가 만들어 내고 소비자가 바꿀 수 없는 경우는 Important다.
- 배포 패키지(`packages/*/src`)에서 소비자에게 보이는 동작이나 공개 API를 바꿨는데 diff에 `.changeset/*.md`가 없음 (테스트·스토리·문서·내부 리팩터링은 제외)

이름, 구조, 리팩터 제안은 최대 Nit이다.

## Nit 개수 제한

Nit은 리뷰 하나에 최대 5개까지만 낸다. 고르기 어려우면 사용자에게 보이는 영향이 큰 것부터 낸다.

## 항상 확인할 것

- **근거 요구**: 동작이나 버그에 관한 모든 지적은 심볼 이름에서 추론하지 말고, 저장소에서 실제로 읽은 소스의 `file:line`을 근거로 든다.
- **데모·예제 접근성**: 문서 사이트(`apps/website`)와 스토리북(`*.stories.tsx`)의 데모 코드는 소비자가 복사해 쓰므로, 키보드 조작·접근 가능한 이름·ARIA 결함이 있으면 지적한다.
- **경계 입력 테스트**: 문자열 파싱·정규식·슬라이스·포맷팅 유틸을 추가하거나 바꿨는데 경계 입력(빈 값, 최대 길이와 그 초과, 구분자·비ASCII 문자가 든 값) 유닛 테스트가 없으면 Nit으로 지적한다.
- **GitHub Actions 워크플로 (`.github/workflows/*.yml`)**: `concurrency`가 job `if`보다 먼저 평가되어 skip될 run이 진행 중인 run을 취소하는 경우, 트리거 이벤트·actor·fork·draft 조합, 실패한 step 뒤에 남는 오래된 결과를 확인한다.

## 경로별 기준

- `scripts/**`, `apps/figma-plugin/**`, `apps/figma-codegen-plugin/**`: 거의 확실하고 심각한 버그만 보고한다.
- `apps/website/content/**`: 깨진 코드 예제, 접근성 결함, 공개 API 불일치만 보고하고 문체·번역 취향은 건너뛴다.

## 지적하지 않는 것

- CI가 이미 막는 것: 빌드 오류, ESLint, TypeScript 타입 오류, Prettier 포맷, Vitest 실패, Storybook 시각 회귀
- `pnpm-lock.yaml`, `CHANGELOG.md`
- 생성 파일: `packages/icons/src/**`(Figma 동기화), `apps/website/content/docs/**/api/**/*.json`
- `Pre-existing` 발견 사항: 이 PR이 만들거나 악화시키지 않은 기존 코드의 문제
