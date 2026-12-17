# 심연의 던전: 솔로 탄막 RPG (Abyss Dungeon v2)

모바일(세로 9:16 터치)과 PC(키보드)를 모두 지원하는 2D 다크 판타지 솔로 탄막 던전 RPG입니다.
별도 빌드 과정 없이 **GitHub Pages에 업로드만 하면 즉시 실행**됩니다.

## GitHub Pages 배포 방법
1. ZIP 압축 해제 후 모든 파일(`index.html`, `css/`, `js/`, `assets/`, `README.md`)을 GitHub 저장소 루트에 업로드합니다.
2. 저장소 **Settings → Pages**에서 Branch를 `main` / `/ (root)`로 저장하면 바로 플레이할 수 있습니다.

## 주요 특징 (v2)
- **메인 로비창**: 직업 선택(검술사·마법사·궁수), 스킬 장착/변경, 장비 강화, 스테이지 선택 후 던전 입장
- **100% 수동 솔로 액션**: 자동사냥 및 AI 팀원 제거, 순수 수동 회피 및 탄막 전투
- **고화질 투명 PNG 일러스트**: 직업 3종, 초반 슬라임 3종, 타락기사 보스 바알자드, 보물상자, 스킬북 포함
- **스킬 선택 & 드롭 시스템**: 몬스터/보스 처치 시 스킬북 드롭 + 보물방 3택 스킬 카드 선택 + 로비/인게임 스킬 슬롯 자유 교체
- **초반 슬라임 몬스터**: 접근 시 접촉 대미지 + 주기적 단발 탄막 발사

## 2인 협업 폴더 구조
- `assets/sprites/` : 투명 PNG 스프라이트 일러스트
- `js/data/` : `classes.js`, `skills.js`, `items.js`, `stages.js` (밸런스·콘텐츠 담당)
- `js/systems/` : `assets.js`, `storage.js`, `audio.js`, `dungeon.js`, `input.js`, `combat.js`, `renderer.js`, `ui.js` (시스템·렌더링 담당)
- `js/engine.js`, `js/main.js`, `js/config.js`, `js/namespace.js` : 엔진 코어

## 조작법
- 이동: 가상 조이스틱 / `WASD` 또는 방향키
- 스킬 1 / 2 / 궁극기: 버튼 터치 / `Q`, `E`, `R`
- 대시(무적 회피): 버튼 터치 / `Space` 또는 `Shift`
- 회복 포션: 버튼 터치 / `1`
- 장비 / 스킬 / 일시정지: `I` / `K` / `Esc(P)`
