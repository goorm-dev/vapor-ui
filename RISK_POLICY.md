# Risk policy

이 파일은 PR 위험도 분류(`@repo/risk-classifier`)의 경로 규칙과 미분류 파일의 LLM 판정 기준을 정한다.
이 파일 자체를 수정하는 PR은 항상 Tier 1로 고정된다.
Tier 0 PR이라도 사람 승인 없이 자동 통과하려면 `AI Code Review`와 `AI Security Review`가 통과하고 미해결 차단 지적(`Important` 및 보안 지적)이 0건이어야 한다.

## 경로 규칙

위에서 아래 순서대로 처음 일치하는 규칙이 파일의 Tier를 결정한다.

- Tier 1 규칙에 일치하는 파일이 1개 이상이면 LLM 호출 없이 `risk: tier-1`로 확정한다.
- Tier 1 파일이 없고 모든 변경 파일이 Tier 0 규칙에 일치하면 LLM 호출 없이 `risk: tier-0`로 확정한다.
- Tier 1 파일이 없으면서 어느 규칙에도 일치하지 않는 파일이 1개 이상 있으면 LLM이 diff를 검토해 판정한다.

| Tier | 규칙명                    | 경로 패턴 (glob)                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | risk-policy               | `RISK_POLICY.md`                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1    | review-guide              | `**/REVIEW.md`, `**/SECURITY_REVIEW.md`, `**/CLAUDE.md`                                                                                                                                                                                                                                                                                                                                                              |
| 1    | skills                    | `skills/**`                                                                                                                                                                                                                                                                                                                                                                                                          |
| 1    | changeset                 | `.changeset/**`                                                                                                                                                                                                                                                                                                                                                                                                      |
| 1    | package-manifest          | `**/package.json`                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1    | bundler-config            | `**/rolldown.config.*`, `apps/website/next.config.*`                                                                                                                                                                                                                                                                                                                                                                 |
| 1    | package-source            | `packages/**`, `!packages/test-utils/**`, `!packages/*/**/*.test.{ts,tsx,js,jsx,mjs,cjs}`, `!packages/*/**/*.stories.{ts,tsx,js,jsx}`, `!packages/*/**/__tests__/**`, `!packages/*/**/__snapshots__/**`, `!packages/**/README.md`, `!packages/**/README.*.md`, `!packages/**/tsconfig.json`, `!packages/**/tsconfig.*.json`, `!packages/**/{vitest,vite,eslint,jest}.config.*`, `!packages/**/{vitest,jest}.setup.*` |
| 1    | scripts                   | `scripts/**`                                                                                                                                                                                                                                                                                                                                                                                                         |
| 1    | github-ci                 | `.github/workflows/**`, `.github/composite/**`                                                                                                                                                                                                                                                                                                                                                                       |
| 1    | github-governance         | `.github/CODEOWNERS`, `.github/renovate.json`, `.github/labeler.yml`                                                                                                                                                                                                                                                                                                                                                 |
| 1    | website-api               | `apps/website/src/app/api/**`                                                                                                                                                                                                                                                                                                                                                                                        |
| 1    | workspace-infra           | `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, `.husky/**`, `**/turbo.json`                                                                                                                                                                                                                                                                                                                                      |
| 0    | docs                      | `docs/**`                                                                                                                                                                                                                                                                                                                                                                                                            |
| 0    | readme                    | `**/README.md`, `**/README.*.md`                                                                                                                                                                                                                                                                                                                                                                                     |
| 0    | contributing              | `CONTRIBUTING.md`, `CONTRIBUTING.*.md`                                                                                                                                                                                                                                                                                                                                                                               |
| 0    | code-of-conduct           | `CODE_OF_CONDUCT.md`                                                                                                                                                                                                                                                                                                                                                                                                 |
| 0    | website-content           | `apps/website/content/**`                                                                                                                                                                                                                                                                                                                                                                                            |
| 0    | package-tests-and-stories | `packages/*/**/*.test.{ts,tsx,js,jsx,mjs,cjs}`, `packages/*/**/*.stories.{ts,tsx,js,jsx}`                                                                                                                                                                                                                                                                                                                            |
| 0    | package-test-dirs         | `packages/*/**/__tests__/**`, `packages/*/**/__snapshots__/**`                                                                                                                                                                                                                                                                                                                                                       |
| 0    | storybook-vrt-screenshots | `apps/storybook/__tests__/screenshots/**`                                                                                                                                                                                                                                                                                                                                                                            |

## LLM 판정 기준

경로 규칙에 일치하지 않는 미분류 파일(`<unclassified_files>`)이 포함된 PR은 LLM이 실제 diff를 검토해 `tier: 0` 또는 `tier: 1`을 판정한다.

### 판단 원칙

- diff에서 구체적인 위험 시나리오(배포 패키지·런타임 동작·보안·CI/게이트 손상)를 직접 근거로 댈 수 있을 때만 `tier: 1`로 판정한다.
- 근거 없는 막연한 가능성이나 "혹시 모르니 보수적으로"라는 이유만으로 `tier: 1`로 올리지 않는다.

### Tier 0 기준

- 문서, 정적 이미지·에셋, 오타 수정, PR·이슈 템플릿 문구 정리, 포맷·에디터·로컬 개발 설정(`.claude/**`, `tsconfig`, 테스트 설정 등)처럼 배포 패키지·보안·CI 게이트에 영향이 없는 변경
- 문서 사이트(`apps/website/src/**`)와 사내 전용 앱(`apps/figma-plugin/**`, `apps/figma-codegen-plugin/**`, `apps/storybook/**`) 내부의 단순 UI·텍스트·스타일·레이아웃·문서 컴포넌트 정리처럼 보안 경계와 핵심 빌드·배포를 해치지 않는 변경

### Tier 1 상향 기준

diff에서 아래 중 하나에 해당하는 구체적 근거를 확인할 수 있으면 `tier: 1`로 판정한다.

1. 빌드·배포 산출물(`.d.ts`·번들 출력 포함)·CI 실행 또는 보안·리뷰 게이트의 동작을 바꾸거나 약화시키는 설정 변경(예: 주요 린트·보안 규칙 비활성화, 테스트·VRT 검증 우회, `manifest.json` 외부 네트워크 권한 확대, `vercel.json` 보안 헤더 약화·오픈 리다이렉트)
2. 실행 가능한 로직 변경 중 런타임 오류·기능 회귀를 유발할 수 있는 변경, 또는 보안 민감 동작(`postMessage`, `eval`, `Function`, `innerHTML`, `dangerouslySetInnerHTML`, 외부 네트워크 요청, 인증·토큰 처리 등)의 추가·변경
