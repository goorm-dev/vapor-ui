# Risk policy

이 파일은 PR 위험도 분류(`@repo/risk-classifier`)의 경로 규칙과 미분류 파일의 LLM 판정 기준을 정한다.
이 파일 자체를 수정하는 PR은 항상 Tier 1로 고정된다.

## 경로 규칙

위에서 아래 순서대로 처음 일치하는 규칙이 파일의 Tier를 결정한다.

- Tier 1 규칙에 일치하는 파일이 1개 이상이면 LLM 호출 없이 `risk: tier-1`로 확정한다.
- Tier 1 파일이 없고 모든 변경 파일이 Tier 0 규칙에 일치하면 LLM 호출 없이 `risk: tier-0`로 확정한다.
- Tier 1 파일이 없으면서 어느 규칙에도 일치하지 않는 파일이 1개 이상 있으면 LLM이 diff를 검토해 판정한다.

| Tier | 규칙명                    | 경로 패턴 (glob)                                                                                                                                                                                                                   |
| ---- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | risk-policy               | `RISK_POLICY.md`                                                                                                                                                                                                                   |
| 1    | review-guide              | `**/REVIEW.md`, `**/SECURITY_REVIEW.md`, `**/CLAUDE.md`                                                                                                                                                                            |
| 1    | agent-config              | `.claude/**`, `.gemini/**`, `skills/**`                                                                                                                                                                                            |
| 1    | changeset                 | `.changeset/**`                                                                                                                                                                                                                    |
| 1    | package-manifest          | `**/package.json`                                                                                                                                                                                                                  |
| 1    | tsconfig                  | `**/tsconfig.json`, `**/tsconfig.*.json`                                                                                                                                                                                           |
| 1    | tooling-config            | `**/{vitest,vite,playwright,next,postcss,eslint,rolldown,jest,source}.config.*`                                                                                                                                                    |
| 1    | plugin-manifest           | `**/manifest.json`                                                                                                                                                                                                                 |
| 1    | build-script              | `**/build.mjs`                                                                                                                                                                                                                     |
| 1    | vercel-config             | `**/vercel.json`                                                                                                                                                                                                                   |
| 1    | test-utils                | `packages/test-utils/**`                                                                                                                                                                                                           |
| 1    | package-source            | `packages/**`, `!packages/*/**/*.test.{ts,tsx,js,jsx,mjs,cjs}`, `!packages/*/**/*.stories.{ts,tsx,js,jsx}`, `!packages/*/**/__tests__/**`, `!packages/*/**/__snapshots__/**`, `!packages/**/README.md`, `!packages/**/README.*.md` |
| 1    | scripts                   | `scripts/**`                                                                                                                                                                                                                       |
| 1    | github-ci                 | `.github/workflows/**`, `.github/composite/**`                                                                                                                                                                                     |
| 1    | github-governance         | `.github/CODEOWNERS`, `.github/renovate.json`, `.github/labeler.yml`                                                                                                                                                               |
| 1    | website-app               | `apps/website/src/**`, `apps/website/scripts/**`                                                                                                                                                                                   |
| 1    | storybook-infra           | `apps/storybook/.storybook/**`, `apps/storybook/__tests__/regressions.test.ts`                                                                                                                                                     |
| 1    | workspace-infra           | `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, `.husky/**`, `**/turbo.json`, `**/{vitest,jest}.setup.*`                                                                                                                        |
| 0    | docs                      | `docs/**`                                                                                                                                                                                                                          |
| 0    | readme                    | `**/README.md`, `**/README.*.md`                                                                                                                                                                                                   |
| 0    | contributing              | `CONTRIBUTING.md`, `CONTRIBUTING.*.md`                                                                                                                                                                                             |
| 0    | code-of-conduct           | `CODE_OF_CONDUCT.md`                                                                                                                                                                                                               |
| 0    | website-content           | `apps/website/content/**`                                                                                                                                                                                                          |
| 0    | package-tests-and-stories | `packages/*/**/*.test.{ts,tsx,js,jsx,mjs,cjs}`, `packages/*/**/*.stories.{ts,tsx,js,jsx}`                                                                                                                                          |
| 0    | package-test-dirs         | `packages/*/**/__tests__/**`, `packages/*/**/__snapshots__/**`                                                                                                                                                                     |
| 0    | storybook-vrt-screenshots | `apps/storybook/__tests__/screenshots/**`                                                                                                                                                                                          |

## LLM 판정 기준

경로 규칙에 일치하지 않는 미분류 파일(`<unclassified_files>`)이 포함된 PR은 LLM이 실제 diff를 검토해 `tier: 0` 또는 `tier: 1`을 판정한다.

### Tier 0 기준

- 문서, 정적 이미지·에셋, 오타 수정, PR 템플릿 문구 정리, 테스트·스토리북 보조 파일 등 배포 패키지·빌드·CI·런타임 보안에 영향이 없는 안전한 변경

### Tier 1 상향 기준

아래 중 하나라도 해당하면 반드시 `tier: 1`로 판정한다.

1. 빌드, CI, 배포, 린트·포맷 정책, 에이전트·리뷰 규칙 또는 외부 서비스 동작에 영향을 주는 설정·템플릿 변경
2. 실행 가능한 코드, 스크립트, HTML·JSX·SVG 주입 가능성, 보안 민감 동작(`postMessage`, `eval`, `Function`, `innerHTML`, 외부 네트워크 요청, 인증·토큰 처리 등)이 포함된 변경
3. 기존 테스트나 품질 검사를 삭제·비활성화·약화하는 변경(`it.skip`, `describe.skip`, `test.skip`, assertion 제거 등)
4. diff가 길이 제한으로 잘린(`truncated: true`) 상태여서 전체 변경의 안전성을 끝까지 확인할 수 없는 경우
5. 안전성을 확신할 수 없는 모호하거나 의심스러운 변경(불확실하면 보수적으로 `tier: 1` 선택)
