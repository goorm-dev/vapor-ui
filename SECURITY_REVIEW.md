# Security review instructions

이 파일은 보안 리뷰가 무엇을 지적하고 어떤 심각도로 낼지만 정한다. 프로젝트 설명과 코딩 규칙은 `CLAUDE.md`에, 일반 코드 리뷰 기준은 `REVIEW.md`에 있다. 하위 폴더의 `SECURITY_REVIEW.md`는 이 기준에 검사를 더한다.

## 처리 원칙

보안 리뷰 지적은 모두 처리한 뒤 스레드를 resolve한다.

- 취약점을 고쳤으면 수정 내용을 댓글로 남기고 resolve한다.
- 실제 취약점이 아니거나 의도된 동작이면 근거를 댓글로 남기고 resolve한다.

## 심각도 기준

구체적인 공격 입력·경로와 실제 보안 영향(공격 시나리오), 그리고 저장소에서 실제로 읽은 소스의 `file:line` 근거를 댈 수 있는 취약점만 낸다. 방어 강화 제안이나 Nit은 내지 않는다.

Important/Nit 2단계 체계에서 이 파일을 포함(`@SECURITY_REVIEW.md`)해 사용할 때는 아래 모든 보안 취약점을 **Important**로 보고한다.

- **Critical**: 원격 코드 실행(RCE), CI 워크플로 스크립트 주입·토큰 탈취, 실제 시크릿·프라이빗 키 노출, 임의 파일 읽기/쓰기, 인증 우회
- **High**: XSS(`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `javascript:`/`data:`/`vbscript:` URL, SVG·스타일 주입), `eval`/`new Function`, SSRF, 오픈 리다이렉트, 권한 상승, 프로토타입 오염(`__proto__`, `constructor`, `prototype`), 공급망 악성 스크립트·의존성 변조, `postMessage` origin·메시지 스키마 미검증으로 인한 민감 동작 실행
- **Medium**: 신뢰할 수 없는 입력에 대한 ReDoS, 클라이언트 번들로의 비공개 설정·내부 정보 유출, 경계 입력 검증 누락으로 보안 가드가 우회되는 경우

## 검토 대상 공격 표면

- **배포 npm 패키지(`packages/*`)**: 소비자 앱에서 렌더링되는 컴포넌트·훅·유틸의 DOM/XSS 주입(`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`), `javascript:`/`data:`/`vbscript:` URL 검증 누락, SVG·인라인 `style` 주입, `eval`/`new Function`, 객체 키 머지·할당을 통한 프로토타입 오염, 비신뢰 입력 ReDoS
- **Next.js 문서 사이트·API(`apps/website`)**: API 라우트 입력 검증·인증·인가 누락, SSRF(사용자 입력 URL로 서버 측 fetch), 오픈 리다이렉트, 서버 전용 시크릿·환경변수의 클라이언트 번들 유출, MDX·HTML 렌더링 주입
- **Figma 플러그인(`apps/figma-plugin`, `apps/figma-codegen-plugin`)**: `postMessage` 수신 측 `event.origin`·메시지 스키마 미검증, UI 웹뷰 DOM 주입
- **스크립트·AI 에이전트(`scripts/*`)**: `exec`/`execSync`/`spawn(..., { shell: true })` 등 셸 명령 주입, 사용자·diff 경로 입력의 경로 탈출(path traversal), PR diff·외부 입력을 통한 프롬프트 주입으로 임의 파일 읽기/쓰기/실행
- **GitHub Actions·공급망(`.github/**`, `package.json`, `.npmrc`)**: `run:` 스크립트 안의 `${{ github.event.* }}` 직접 보간으로 인한 스크립트 주입, `pull_request_target` + head 체크아웃/실행, 작업에 필요 이상으로 넓은 `permissions`, 토큰·시크릿의 AI 에이전트 환경·로그·아티팩트·코멘트 유출, `preinstall`/`postinstall`/`prepare` 등 라이프사이클 스크립트 변조 및 의심스러운 외부 URL·git 의존성·`.npmrc` 레지스트리 변조
- **하드코딩된 실제 시크릿**: API 키, PAT/OAuth 토큰, 프라이빗 키, 서명 키, 웹훅 URL 등 실제 자격 증명 노출

## 지적하지 않는 것

- 방어 강화 제안, 스타일·취향, Nit, 구체적인 공격 시나리오가 없는 이론적 가능성
- 테스트·스토리·문서·예제에 들어 있는 명백한 더미·플레이스홀더 토큰(`test-token`, `example`, `fake`, `mock`, `xxx`, 문서용 샘플 키 등)
- 정적 문서 사이트나 로컬 빌드 스크립트에 대한 이론적 DoS·rate-limit 부재
- `Pre-existing` 발견 사항: 이 PR이 도입하거나 악화시키지 않은 기존 코드의 문제
- 일반 버그·컨벤션·접근성 등 비보안 문제(`REVIEW.md` 대상)
- CI가 이미 막는 정적 오류: ESLint, TypeScript 타입 오류, Prettier 포맷, Vitest 실패
- `pnpm-lock.yaml`, `CHANGELOG.md`, 생성 파일(`packages/icons/src/**`, `apps/website/content/docs/**/api/**/*.json`)
