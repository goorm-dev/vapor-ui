# Risk policy

이 파일은 PR 위험도 분류(`@repo/risk-classifier`)의 경로 규칙과 미분류 파일의 LLM 판정 기준을 정한다.
이 파일 자체를 수정하는 PR은 항상 Tier 1로 고정된다.
Tier 0 PR이라도 사람 승인 없이 자동 통과하려면 `AI Code Review`와 `AI Security Review`가 통과하고 미해결 차단 지적(`Important` 및 보안 지적)이 0건이어야 한다.
`packages/core/src/**`, `packages/composites/src/**`, `apps/storybook/**`를 바꾸면 Visual Regression 체크 5개(`build-storybook`과 브라우저별 `test` 4개)도 통과해야 한다.
지적을 해결한 뒤에는 write 이상 권한자가 PR에 `/recheck` 댓글을 남겨 재평가한다.

## 경로 규칙

위에서 아래 순서대로 처음 일치하는 규칙이 파일의 Tier를 결정한다.

- Tier 1 규칙에 일치하는 파일이 1개 이상이면 LLM 호출 없이 `risk: tier-1`로 확정한다.
- Tier 1 파일이 없고 모든 변경 파일이 Tier 0 규칙에 일치하면 LLM 호출 없이 `risk: tier-0`로 확정한다.
- Tier 1 파일이 없으면서 어느 규칙에도 일치하지 않는 파일이 1개 이상 있으면 LLM이 diff를 검토해 판정한다.

| Tier | 규칙명                    | 경로 패턴 (glob)                                                                                                                  |
| ---- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1    | risk-policy               | `RISK_POLICY.md`                                                                                                                  |
| 1    | review-guide              | `**/REVIEW.md`, `**/SECURITY_REVIEW.md`, `**/CLAUDE.md`                                                                           |
| 1    | skills                    | `skills/**`                                                                                                                       |
| 1    | changeset-config          | `.changeset/config.json`                                                                                                          |
| 1    | package-manifest          | `**/package.json`                                                                                                                 |
| 1    | bundler-config            | `**/rolldown.config.*`, `packages/rolldown-config/**`, `apps/website/next.config.*`                                               |
| 1    | public-api-entry          | `packages/*/src/index.{ts,tsx}`, `packages/*/src/components/*/index.{ts,tsx}`, `packages/*/src/components/*/index.parts.{ts,tsx}` |
| 1    | gate-and-release-scripts  | `scripts/ai-code-review/**`, `scripts/risk-classifier/**`, `scripts/changelog/**`                                                 |
| 1    | github-ci                 | `.github/workflows/**`, `.github/composite/**`                                                                                    |
| 1    | github-governance         | `.github/CODEOWNERS`, `.github/renovate.json`, `.github/labeler.yml`                                                              |
| 1    | website-api               | `apps/website/src/app/api/**`                                                                                                     |
| 1    | workspace-infra           | `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, `.husky/**`, `**/turbo.json`                                                   |
| 0    | docs                      | `docs/**`                                                                                                                         |
| 0    | readme                    | `**/README.md`, `**/README.*.md`                                                                                                  |
| 0    | contributing              | `CONTRIBUTING.md`, `CONTRIBUTING.*.md`                                                                                            |
| 0    | code-of-conduct           | `CODE_OF_CONDUCT.md`                                                                                                              |
| 0    | website-content           | `apps/website/content/**`                                                                                                         |
| 0    | package-tests-and-stories | `packages/*/**/*.test.{ts,tsx,js,jsx,mjs,cjs}`, `packages/*/**/*.stories.{ts,tsx,js,jsx}`                                         |
| 0    | package-test-dirs         | `packages/*/**/__tests__/**`, `packages/*/**/__snapshots__/**`, `packages/*/**/__testfixtures__/**`                               |
| 0    | storybook-vrt-screenshots | `apps/storybook/__tests__/screenshots/**`                                                                                         |

## LLM 판정 기준

경로 규칙에 일치하지 않는 미분류 파일(`<unclassified_files>`)이 포함된 PR은 LLM이 실제 diff를 검토해 `tier: 0` 또는 `tier: 1`을 판정한다.

### 판단 원칙

- diff에서 구체적인 위험 시나리오(공개 API·릴리스 계약 변경, 광범위한 런타임·접근성 회귀, 보안·CI·게이트 손상)를 직접 근거로 댈 수 있을 때만 `tier: 1`로 판정한다.
- 근거 없는 막연한 가능성이나 "혹시 모르니 보수적으로"라는 이유만으로 `tier: 1`로 올리지 않는다.

### Tier 0 기준

- 문서, 정적 이미지·에셋, 오타 수정, PR·이슈 템플릿 문구 정리, 포맷·에디터·로컬 개발·테스트·린트 설정(`.claude/**`, `tsconfig`, `vitest`/`eslint` 설정, 테스트 유틸)처럼 보안·CI 게이트를 약화시키지 않는 변경
- 문서 사이트(`apps/website/src/**`), 사내 전용 앱(`apps/figma-plugin/**`, `apps/figma-codegen-plugin/**`, `apps/storybook/**`), 내부 추출·변환 스크립트(`scripts/docs-extractor/**`, `scripts/docs-translator/**`, `scripts/icon-extractor/**`, `scripts/extract-composites/**`) 내부의 UI·스타일·문서·추출 로직 정리 및 버그 수정처럼 보안 경계와 핵심 빌드·배포를 해치지 않는 변경
- 패키지(`packages/*`) 내부의 공개 API 시그니처·동작 계약을 바꾸지 않는 소규모 리팩터링, 미사용 내부 코드 제거, JSDoc·타입 주석 정리
- 패키지(`packages/*`) 내부에서 영향 범위가 국소적이고(단일 컴포넌트·유틸 수준) 테스트로 검증되며, 새 공개 API 추가나 breaking change 없이 명백한 결함만 바로잡는 `patch` 수준의 버그 수정(동반된 `patch` `.changeset/*.md` 포함)

### Tier 1 상향 기준

diff에서 아래 중 하나에 해당하는 구체적 근거를 확인할 수 있으면 `tier: 1`로 판정한다.

1. **공개 API·릴리스 계약 변경**: `.changeset/*.md`에 `minor` 또는 `major`가 포함되거나, 공개 props·반환값·기본값·시그니처·export의 추가·제거·breaking change가 있는 변경
2. **광범위하거나 고위험인 런타임·접근성 변경**: 다수 컴포넌트에 공통 적용되는 코어 유틸·훅·렌더 파이프라인·스타일/토큰 체계의 동작 변경, 접근성(ARIA·키보드 내비게이션·포커스 관리) 동작 변경, 또는 테스트 근거 없이 회귀 위험이 큰 복잡한 로직 변경
3. **빌드·배포·CI·보안 게이트 약화**: 빌드·배포 산출물(`.d.ts`·번들 출력 포함)·CI 실행 또는 보안·리뷰·테스트 게이트의 동작을 바꾸거나 약화시키는 설정·코드 변경(예: 주요 린트·보안 규칙 비활성화, 테스트·VRT 검증 우회, `manifest.json` 외부 네트워크 권한 확대, `vercel.json` 보안 헤더 약화·오픈 리다이렉트)
4. **보안 민감 동작**: `postMessage`, `eval`, `Function`, `innerHTML`, `dangerouslySetInnerHTML`, 외부 네트워크 요청, 인증·토큰 처리, 파일 시스템·셸 명령 실행 등 보안 민감 동작의 추가·변경
