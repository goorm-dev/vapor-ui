<!--
PR title: follow Conventional Commits. e.g. feat(button): add loading state
PR 제목은 Conventional Commits 형식으로 씁니다. 예) feat(button): add loading state
-->

## Summary

<!--
What changed and why, in 1-3 lines. Lead with the why.
무엇을 왜 바꿨는지 1~3줄로 씁니다. 이유를 먼저 씁니다.
-->

Jira: VAPOR-xxx

<!--
For a GitHub issue, add "Closes #123". External contributors: delete the Jira line.
GitHub 이슈는 "Closes #123"을 덧붙입니다. 외부 기여자는 Jira 줄을 지웁니다.
-->

## Review focus

<!--
Where reviewers should look closely, risks, and decisions you are unsure about.
Never fold risks into <details>. Nothing special? Delete this whole section.
리뷰어가 집중해서 볼 곳, 위험, 확신이 없는 결정을 씁니다.
위험은 <details>로 접지 않습니다. 특별히 없으면 섹션째 지웁니다.
-->

## Release impact

<!--
List the affected packages next to each level, and delete levels with no package.
It must match the changesets. No public API or user-visible behavior change (tests, docs, CI, internal refactor) means none. Bug fixes need a changeset.
For major, also fill in the Breaking change section below.
수준마다 해당 패키지를 적고, 패키지가 없는 수준은 지웁니다. changeset과 같아야 합니다.
외부 API나 사용자가 보는 동작이 바뀌지 않으면(테스트, 문서, CI, 내부 리팩터) none입니다. 버그 수정은 changeset을 남깁니다.
major라면 아래 Breaking change 섹션도 채웁니다.
-->

- none
- patch:
- minor:
- major:

<!--
Optional sections. To use one, delete the comment lines right above and below it.
선택 섹션입니다. 쓰려면 바로 위아래의 주석 줄을 지웁니다.
-->

<!--
## Breaking change

What breaks, and how to migrate (before/after code).
무엇이 깨지는지, 어떻게 옮기는지(전후 코드)를 씁니다.
-->

<!--
## Visual change

Storybook story link, then Before/After screenshots.
Storybook story 링크와 Before/After 스크린샷을 붙입니다.

| Before | After |
| ------ | ----- |
|        |       |
-->

<!--
## Implementation notes

<details>
<summary>Details</summary>

How it works, the approach you chose, and alternatives you considered.
구현 방식, 고른 접근, 검토한 대안을 씁니다.

</details>
-->

<!--
## Verification

<details>
<summary>Details</summary>

How you confirmed the behavior: commands, scenarios, results. Keep it apart from implementation notes.
동작을 어떻게 확인했는지 명령, 시나리오, 결과로 씁니다. 구현 상세와 나눠 씁니다.

</details>
-->

## Checklist

- [ ] Tests added or updated <!-- If not, say why. / 안 했다면 이유를 씁니다. -->
- [ ] Storybook or docs updated <!-- If not, say why. / 안 했다면 이유를 씁니다. -->
