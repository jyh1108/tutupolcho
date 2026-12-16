# tutupolcho

tuturu x polcho collaboration

polcho와 tuturu8005가 함께 작업하는 협업 레포지토리입니다.

## 브랜치 구조

| 브랜치 | 역할 |
| --- | --- |
| `main` | 최종 브랜치. 완성된 결과물만 들어갑니다. |
| `sub` | 합치는 브랜치. 각자 작업은 PR로 여기로 합칩니다. |
| `polcho` | polcho 작업 브랜치 |
| `tuturu` | tuturu 작업 브랜치 |

## 작업 흐름

1. 각자 자기 브랜치(`polcho` / `tuturu`)에서 작업합니다.
2. 작업이 끝나면 `sub` 브랜치로 Pull Request를 올립니다.
   - 예: `polcho` -> `sub`, `tuturu` -> `sub`
3. PR 내용을 서로 확인한 뒤 `sub`에 머지합니다.
4. `sub`에서 확인이 끝난 결과물은 `main`으로 합칩니다.
   - 예: `sub` -> `main`

## 규칙

- `main`과 `sub`에는 직접 푸시하지 말고, PR로 합쳐주세요.
- PR 제목에는 무엇을 했는지 한눈에 보이게 적어주세요.
- PR이 올라오면 히요리(Muse)가 확인해서 polcho에게 요약 알림을 보냅니다.
