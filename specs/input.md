# Input

| 속성          | 값                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------- |
| 컴파운드 패턴 | 아니오                                                                                            |
| Base UI 종속  | `Input` (`@base-ui/react/input`, `Field.Control` 기반)                                            |
| FIGMA 링크    | 없음. Figma 컴포넌트를 만들지 않습니다                                                            |
| 공개 범위     | `@vapor-ui/core` 루트 export. 문서 사이트 페이지 없음. Notion Core DB에 "문서 사이트 비공개" 표기 |
| 티켓          | VAPOR-438. 후속: `SearchInput`·`FileInput`(VAPOR-447) composite가 이 Input 위에서 만들어짐        |

## 1. Anatomy

- 단일 요소 `Input` (`<input>`). 자식 요소가 없습니다.
- 기본 스타일과 interaction을 포함한 core primitive입니다. 기존 `TextInput`이 `type="file"`을 지원하지 않아서 추가합니다.

## 2. 스펙

### 공개 범위

- `packages/core`의 루트 barrel에서 export합니다. composites가 `@vapor-ui/core` 루트로만 core를 가져오기 때문입니다.
- 문서 사이트에는 페이지를 만들지 않습니다. `scripts/docs-extractor/src/write.ts`의 `PAGE_FOR_COMPONENT`에 `input: null`을 넣어 CI를 통과시킵니다.
- JSDoc에 `@experimental` 같은 안정성 표시를 하지 않습니다.

### API

- `type`: 텍스트 계열 6개(`text`·`email`·`password`·`url`·`tel`·`search`)와 `file`만 받습니다. `number`·`date` 계열은 보류입니다.
- 값은 네이티브 계약(`value`·`defaultValue`·`onChange`)을 따릅니다. 파일은 `event.target.files`로 읽습니다.
- `onValueChange`는 Base UI에 그대로 통과시킵니다. `type="file"`에서는 이 콜백이 `C:\fakepath\…` 문자열만 넘깁니다. 파일 객체가 필요하면 `onChange`를 씁니다.
- `size` (`sm`·`md`·`lg`·`xl`), `invalid`는 `TextInput`과 같은 recipe를 씁니다.
- `ref`는 `<input>` 요소로 전달합니다.

### 접근성

- `invalid`이면 `aria-invalid`를 렌더합니다.
- `required`는 `useFieldRequired`로 감싼 `Field`에 알립니다.

### 논리 상태

- `data-*` 상태 속성(`disabled`·`readonly`·`required`·`invalid`)을 렌더합니다.

### 인터랙션 상태

- recipe의 `interaction({ type: 'form' })`을 씁니다 (`TextInput`과 공유).

### 시각 옵션

- size - `sm`·`md`·`lg`·`xl` (`TextInput` recipe와 같음)
- invalid - `true`·`false`
- `type="file"`의 `::file-selector-button`은 스타일링하지 않습니다. 파일 UI(버튼·파일명·칩)는 `FileInput` composite가 네이티브 입력을 숨기고 직접 그립니다.

### 내부 구성

- 없음.

## TextInput과의 책임 분리

`TextInput`은 `Input` 위의 얇은 래퍼로 다시 짭니다. `TextInput`의 공개 API는 바뀌지 않습니다.

| 책임                                                    | 위치        |
| ------------------------------------------------------- | ----------- |
| recipe (size sm–xl·invalid·interaction)                 | `Input`     |
| `aria-invalid`, `data-*` 상태, `useFieldRequired`       | `Input`     |
| 텍스트 `type` 제한, 문자열 `value`·`onValueChange` 제어 | `TextInput` |
| `useInputGroup` 글자 수 연동 (`InputGroup.Counter`)     | `TextInput` |

- 그래서 `InputGroup` 안의 `<Input>`에서는 `InputGroup.Counter`가 동작하지 않습니다.

## 레거시 대비 Keep/Drop

기준: vapor-components 0.44.3 `Input` (reactstrap `Input` 래퍼).

| 레거시                                                    | 판정                   | core                                                |
| --------------------------------------------------------- | ---------------------- | --------------------------------------------------- |
| `type` 텍스트 계열                                        | Keep                   | `TextInput`                                         |
| `type="file"`                                             | Replace                | `FileInput` composite (VAPOR-447)                   |
| `type="textarea"` / `"select"` / `"checkbox"` / `"radio"` | Replace                | `Textarea` / `Select` / `Checkbox` / `Radio`        |
| `type="number"` / `date` 계열 / 그 밖의 타입              | 보류                   | 사용처 수 확인 후 결정 (`date`는 `DatePicker` 후보) |
| `bsSize` sm–xl                                            | Keep (이름 변경)       | `size`                                              |
| `counter`                                                 | Replace                | `InputGroup.Counter`                                |
| `maxLength` (`number \| string \| null`)                  | Keep (`number`로 좁힘) | `maxLength`                                         |
| `invalid`                                                 | Keep                   | `invalid`                                           |
| `innerRef`                                                | Replace                | `ref`                                               |
| `containerClassName`, reactstrap `valid`·`plaintext`      | Drop                   | `Field`·`InputGroup`으로 감싸기                     |

## 테스트 계획

구현 단계에서 아래 목록으로 TDD(red→green)를 합니다. VAPOR-454(`describeConformance` 계약 보강)가 머지된 뒤에 맞춥니다.

### 공통

- [ ] `describeConformance` 통과
- [ ] axe 위반 없음 (`Field.Label`과 함께 렌더)

### 레거시 Keep 동작

- [ ] `type`을 주지 않으면 `<input type="text">`로 동작한다 (레거시 기본값 `text`)
- [ ] `type` 텍스트 계열 6개(`text`·`email`·`password`·`url`·`tel`·`search`)를 그대로 `<input>`에 렌더한다
- [ ] `size` `sm`·`md`·`lg`·`xl`가 각각 다른 recipe class를 적용한다 (레거시 `bsSize`)
- [ ] `maxLength={n}`이 네이티브 `maxlength` 속성으로 렌더된다
- [ ] `invalid`이면 `aria-invalid="true"`와 `data-invalid`를 렌더한다. 아니면 둘 다 없다
- [ ] `ref`가 `HTMLInputElement`를 받는다 (레거시 `innerRef` 대체)
- [ ] `disabled`이면 네이티브 `disabled`와 `data-disabled`를 렌더한다
- [ ] 나머지 props(`placeholder`·`name`·`id` 등)를 `<input>`에 그대로 전달한다

### 새 동작

- [ ] `type="file"`일 때 `onChange`의 `event.target.files`로 선택한 파일을 받는다
- [ ] `type="file"`일 때 `onValueChange`는 파일 객체가 아닌 문자열을 받는다 (한계 고정)
- [ ] 네이티브 계약: `defaultValue`(비제어)와 `value`+`onChange`(제어)가 동작한다
- [ ] `Field` 안에서 `required`를 주면 `Field`가 required 상태가 된다 (`useFieldRequired`)

### 회귀

- [ ] `TextInput`을 `Input` 래퍼로 바꾼 뒤 기존 `text-input.test.tsx`가 수정 없이 통과한다 (공개 API 불변)

## 릴리스

- changeset: `@vapor-ui/core` minor

## 보류

- **Storybook 미작성** (core 규칙 예외): 공개 컴포넌트는 Default + TestBed 스토리가 규칙이지만 `Input` 스토리는 만들지 않습니다. 시각 회귀는 recipe를 공유하는 `TextInput` TestBed로 잡습니다.
- **`number`·`date` 계열 `type`** (엔지니어링): 레거시 사용처 수 확인 후 결정합니다. `date`는 `DatePicker` 후보입니다.
- **레거시 focus origin 구분** (확인 필요): 레거시는 `useFocusOrigin`으로 키보드·마우스 포커스 스타일을 나눴습니다. Keep/Drop 표에 없습니다. core `interaction` 믹스인으로 대체해도 되는지 확인이 필요합니다.
- **`type="file"`에 recipe 적용 범위** (확인 필요): `height`·`padding`·`box-shadow`가 파일 입력에도 그대로 걸립니다. `FileInput`이 네이티브 입력을 숨기므로 문제없다고 보는지 확인이 필요합니다.
- **recipe 위치** (확인 필요): `text-input.css.ts`의 `root` recipe를 `Input` 쪽으로 옮길지, 그대로 두고 import할지 정하지 않았습니다.
