# 심연의 던전: 듀오 탄막 RPG (Abyss Dungeon Duo)

모바일(세로 9:16 터치)과 PC(키보드/마우스)를 모두 지원하는 2D 다크 판타지 탄막 던전 RPG입니다.
별도의 빌드 도구(Webpack/Vite 등) 없이 **GitHub Pages에 바로 업로드하여 실행**할 수 있도록 순수 HTML5 Canvas + 바닐라 JS 모듈 구조로 설계되었습니다.

---

## 1. GitHub Pages 배포 방법 (1분 완료)

1. GitHub에서 새 저장소(Repository)를 생성합니다. (예: `abyss-dungeon-duo`)
2. 이 ZIP 파일의 압축을 풀고 **모든 파일(`index.html`, `css/`, `js/`, `README.md` 등)**을 저장소 루트에 업로드(Push)합니다.
3. 저장소 상단 메뉴 **Settings → Pages**로 이동합니다.
4. **Source**에서 `Deploy from a branch` 선택 후, Branch를 `main` / `/ (root)`로 지정하고 **Save**를 누릅니다.
5. 약 1분 뒤 발급되는 `https://<아이디>.github.io/<저장소명>/` 주소로 PC 및 모바일에서 바로 플레이할 수 있습니다.

---

## 2. 2인 협업 권장 폴더 구조 및 역할 분담

코드 충돌(Merge Conflict)을 최소화하기 위해 **데이터 / 시스템 / 렌더링 / UI**를 14개 파일로 세분화했습니다.

```text
├── index.html                # 메인 진입점 및 HUD 레이아웃
├── css/
│   └── style.css             # 모바일/PC 반응형 다크 판타지 UI 스타일
└── js/
    ├── namespace.js          # 전역 네임스페이스(window.Abyss) & 공용 수학 유틸
    ├── config.js             # 밸런스 상수, 아레나 크기, 등급/색상 설정
    ├── data/                 # [콘텐츠/밸런스 담당 추천]
    │   ├── skills.js         # 스킬 데이터 (쿨타임, 배율, 설명)
    │   ├── items.js          # 장비 풀, 등급 배율, 드롭 생성 로직
    │   └── stages.js         # 1-1 ~ 1-5 스테이지, 몬스터, 보스 데이터
    ├── systems/              # [시스템/엔진 담당 추천]
    │   ├── storage.js        # LocalStorage 자동 저장/불러오기
    │   ├── audio.js          # Web Audio API 기반 효과음 합성기
    │   ├── dungeon.js        # 던전 방 생성, 포탈 연결, 보물방/보스방 배치
    │   ├── input.js          # 가상 조이스틱 + 모바일 버튼 + PC 키보드 통합 입력
    │   ├── combat.js         # 전투, 탄막 패턴, 장판(Telegraph), AI 동료, 자동전투
    │   ├── renderer.js       # 2D Canvas 그래픽, 캐릭터/보스/아레나/이펙트 렌더링
    │   └── ui.js             # HUD 갱신, 미니맵, 인벤토리/강화/스테이지 모달
    ├── engine.js             # 메인 게임 루프 & 상태 머신
    └── main.js               # 앱 초기화 및 실행
```

### 추천 역할 분담 예시
- **개발자 A (코어 시스템 & 전투)**: `combat.js`, `dungeon.js`, `input.js`, `engine.js`, `storage.js`
- **개발자 B (그래픽, UI & 콘텐츠)**: `renderer.js`, `ui.js`, `style.css`, `data/stages.js`, `data/items.js`, `data/skills.js`, `audio.js`

---

## 3. 조작법

| 기능 | 모바일 (터치) | PC (키보드) |
| :--- | :--- | :--- |
| **이동** | 좌측 하단 가상 조이스틱 | `W A S D` 또는 방향키 |
| **스킬 1 (십자 검기)** | `Lv.2` 버튼 | `Q` |
| **스킬 2 (심연 파동 / 탄막 제거)** | `Lv.3` 버튼 | `E` |
| **궁극기 (성광 심판)** | `궁극기` 버튼 | `R` |
| **대시 (무적 회피)** | `대시` 버튼 | `Space` 또는 `Shift` |
| **회복 포션** | 포션 버튼 | `1` |
| **자동전투 토글** | 좌측 `자동전투` 스위치 | `T` |
| **장비 / 인벤토리** | 우측 상단 `≡` 또는 좌측 가방 버튼 | `I` 또는 `Tab` |
| **일시정지** | 우측 상단 `\|\|` 버튼 | `Esc` 또는 `P` |

---

## 4. 콘텐츠 추가 가이드

- **새 스테이지 추가**: `js/data/stages.js`의 `STAGES` 배열에 `id: "1-6"` 객체를 추가하면 스테이지 선택창과 해금 시스템에 자동 반영됩니다.
- **새 장비 추가**: `js/data/items.js`의 `BASE_ITEMS` 배열에 무기/방어구/반지/성유물을 추가하면 보물상자 및 보스 드롭 풀에 자동 편입됩니다.
- **이미지 스프라이트 교체**: 현재 캐릭터와 보스는 `js/systems/renderer.js`에서 프로시저럴 캔버스로 그려집니다. 추후 도트/일러스트 PNG를 추가할 때 `renderer.js`의 `drawHero()`, `drawBoss()` 내부만 `ctx.drawImage(...)`로 교체하면 다른 시스템 수정 없이 바로 그래픽을 업그레이드할 수 있습니다.
