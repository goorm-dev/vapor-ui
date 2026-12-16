# ADR-0003: VRT는 Linux Docker의 chromium 하나로 검사합니다

- **상태**: Proposed
- **날짜**: 2026-12-08
- **관련**: VAPOR-425, VAPOR-423, VAPOR-426 (#912), VAPOR-424 (#913)

## Context

VRT(시각 회귀 테스트)는 Storybook의 Test Bed 스토리 49개를 Playwright로 찍어 저장소에 커밋한 baseline PNG와 비교합니다. 이 ADR 전에는 PR마다 `macos-latest` 러너 5대(Storybook 빌드 1대, chrome·edge·firefox·safari 4대)가 돌았고 PR 차단 시간은 345초였습니다. baseline은 엔진마다 따로 있었고, 기여자가 로컬 macOS에서 `--update-snapshots`로 갱신했습니다.

VAPOR-423에서 이 구성을 실측했습니다.

- 차단 시간은 엔진 수보다 러너 OS와 잡 준비 비용(잡마다 checkout과 pnpm install)이 정했습니다.
- `edge` 프로젝트는 `channel` 없이 번들 Chromium에 UA만 바꾼 설정이라 `chrome`과 스냅숏 50쌍이 바이트 단위로 같았습니다.
- 2025-07부터 2026-11까지 baseline을 바꾼 커밋 100개 가운데 Chromium은 그대로이고 Firefox나 WebKit만 바뀐 커밋은 13개였습니다. 실제 엔진 버그로 확인된 것은 #291(`fix(radio): adjust indicator size for border in firefox`) 1건입니다. 나머지는 브라우저 업그레이드에 따른 변화나 관련 없는 PR의 flaky였고, 3건(#237, #389, #453)은 이미지를 확인하지 못했습니다.

검토한 선택지는 세 가지입니다.

| 선택지                            | 내용                                                                     | 결과                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| macOS 유지                        | `edge`만 빼고 macOS 버전을 고정                                          | 차단 시간과 macOS 러너 비용이 그대로 남아 반려                                                |
| Linux 3엔진 + macOS WebKit 안전망 | PR은 Linux chromium·firefox·webkit, main push 뒤 macOS WebKit 1잡 (#915) | baseline 4벌과 macOS 동기화 자동화를 유지해야 함. 17개월에 1건인 신호에 비해 비용이 커서 반려 |
| Linux chromium 1엔진              | PR은 Linux chromium만                                                    | 채택                                                                                          |

## Decision

- PR VRT는 `mcr.microsoft.com/playwright:v<버전>-noble` 컨테이너의 Linux 러너 1잡에서 chromium 하나로 돌립니다. 검사 대상은 PR의 merge commit입니다.
- PR VRT는 `packages/core/src/**`, `packages/composites/src/**`, `apps/storybook/**`, `.github/workflows/test-regressions.yml` 중 하나를 바꾼 PR에서만 돕니다. 이 밖의 변경(예: `pnpm-workspace.yaml`의 React catalog 버전)이 렌더링에 영향을 줄 수 있으면 Visual Regression 워크플로를 `workflow_dispatch`로 직접 실행합니다. 실행할 때 브랜치는 PR 브랜치를 고릅니다. 수동 실행은 PR의 merge commit이 아니라 그 브랜치의 HEAD를 검사합니다.
- baseline은 `{storyId}-chromium-linux.png` 한 벌뿐입니다. baseline은 CI에서만 만듭니다. 로컬에서 `--update-snapshots`로 만들지 않고, 로컬 macOS 실행이 남기는 `*-darwin.png`는 `.gitignore`로 막습니다.
- 의도한 UI 변경은 Update Visual Snapshots 워크플로의 `promote`로 반영합니다. PR VRT가 이미 찍은 actual 이미지를 승격하므로 다시 찍지 않습니다. manifest의 `headSha`가 브랜치 HEAD와 다르면 중단합니다. artifact가 만료(7일)됐으면 `recapture`로 전부 다시 찍습니다.
- 스크린샷을 찍기 전에 body가 `sb-show-main`이고 `sb-show-errordisplay`가 아닌지 확인합니다. 렌더링 중 예외가 난 스토리도 `sb-show-main`이 잠깐 붙기 때문입니다. 다만 이 검사는 조건을 처음 만족한 순간 통과하므로, mount가 늦게 끝나거나 실패하는 스토리는 그 전 화면을 찍을 수 있습니다. Storybook의 렌더링 완료 신호를 기다리지는 않습니다.
- `@playwright/test`, `playwright`, Docker 이미지 태그는 같은 버전으로 고정하고 Renovate가 한 PR로 올립니다. 1패치만 어긋나도 컨테이너에서 브라우저를 찾지 못하기 때문입니다.
- 지원 브라우저 기준은 Baseline widely available(Chrome/Edge 111 이상, Firefox 113 이상, Safari/iOS 16.4 이상)으로 둡니다. VRT가 렌더링을 검증하는 것은 이 가운데 chromium뿐입니다. 공개 문서와 `.browserslistrc`는 만들지 않습니다.

## Consequences

**쉬워지는 것**

- 테스트는 러너 1대에서 돌고, 리포트를 합치는 `merge-reports` 잡이 러너 1대를 더 씁니다. macOS 러너는 어느 워크플로에서도 쓰지 않습니다. 차단 시간은 108초입니다(3회 중앙값).
- baseline은 49장입니다. 이 ADR 전 macOS 4엔진 구성은 200장이었고, 반려한 Linux 3엔진 + macOS WebKit 안이었다면 196장(147장 + 49장)이었습니다. 갱신 커밋과 리뷰가 그만큼 가벼워집니다.
- 기여자의 로컬 OS가 baseline에 영향을 주지 않습니다.

**어려워지는 것**

- Firefox와 WebKit에서만 생기는 회귀는 어디서도 잡지 못합니다. #291 같은 버그는 사용자 제보로 알게 됩니다.
- macOS의 글꼴 렌더링은 검증하지 않습니다.
- baseline을 로컬에서 만들 수 없으므로 UI를 바꾼 PR은 CI를 한 번 거쳐야 합니다. 외부 기여자는 `promote` 실행을 메인테이너에게 요청해야 합니다.

**다시 검토할 조건**

- VRT가 있었다면 잡았을 Firefox나 Safari 렌더링 버그가 사용자 제보로 들어올 때
- Storybook 스토리나 core 컴포넌트가 엔진별 분기(CSS 해킹, 브라우저 감지)를 새로 갖게 될 때
