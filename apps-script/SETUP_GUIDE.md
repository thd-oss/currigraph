# CurriGraph 3학년 통합 DB — Apps Script 1회 배포 가이드

웹앱(`CurriGraph`)에서 Google Sheets(`CurriGraph_3학년_통합DB`) 및 Google Drive 프로젝트 산출물 폴더에 직접 저장·불러오기·폴더 생성을 수행하기 위한 **1회 배포 절차**입니다.

---

## 1단계: Apps Script에 `Code.gs` 등록

1. Google Drive의 `CurriGraph_교육과정_재구성 / 03_앱_데이터베이스` 폴더에서 **`CurriGraph_3학년_통합DB`** 스프레드시트를 엽니다.
2. 상단 메뉴에서 **확장 프로그램 → Apps Script**를 클릭합니다.
3. 기본 `Code.gs` 내용을 모두 지우고, 본 저장소의 [`apps-script/Code.gs`](./Code.gs) 전체 코드를 붙여넣은 뒤 저장(`⌘+S` / `Ctrl+S`)합니다.
4. 좌측 상단 프로젝트 이름을 **`CurriGraph_Sync_API`**로 변경합니다.

---

## 2단계: 비밀 토큰 생성 및 웹 앱 배포

1. 스프레드시트 탭으로 돌아가 **새로고침**합니다(상단 메뉴에 **`CurriGraph 관리`** 메뉴가 추가됩니다).
2. **`CurriGraph 관리 → 비밀 토큰 생성/보기`**를 클릭합니다.
   - 처음 실행 시 Google 계정 권한 승인이 필요합니다(**고급 → 안전하지 않음으로 이동 → 허용**).
   - 표시된 **비밀 토큰**을 안전한 곳에 복사해 둡니다(코드나 GitHub에는 절대 커밋하지 않습니다).
   - 선택 사항: **`CurriGraph 관리 → 시트 서식 정렬`**을 한 번 실행해 8개 시트의 헤더 고정·색상·열 너비를 정리할 수 있습니다.
3. 다시 **Apps Script** 창으로 이동해 우측 상단 **배포 → 새 배포**를 클릭합니다.
4. 설정값을 아래와 같이 지정합니다.
   - **유형**: `웹 앱`
   - **설명**: `CurriGraph DB Sync v1`
   - **다음 사용자 인증 정보로 실행**: **`나`**
   - **액세스 권한이 있는 사용자**: **`모든 사용자`**
5. **배포**를 누르고 생성된 **웹 앱 URL**(`https://script.google.com/macros/s/.../exec`)을 복사합니다.

> **보안 안내**: 액세스 권한이 `모든 사용자`여도 모든 `doGet` / `doPost` 요청은 `CURRI_SECRET_TOKEN` 검증을 통과해야만 데이터를 읽고 쓸 수 있습니다. 토큰을 분실하거나 교체해야 하면 `CurriGraph 관리 → 비밀 토큰 재발급` 또는 Apps Script **프로젝트 설정 → 스크립트 속성**에서 `CURRI_SECRET_TOKEN`을 수정하세요.

---

## 3단계: CurriGraph 웹앱에 연결

1. CurriGraph 웹앱을 열고 상단(또는 설정 모달)의 **`드라이브 연결`** 메뉴를 클릭합니다.
2. 아래 두 항목을 입력합니다.
   - **웹 앱 URL**: 2단계에서 복사한 `.../exec` 주소
   - **비밀 토큰**: 2단계에서 복사한 `CURRI_SECRET_TOKEN` 값
3. **`연결 테스트`** 버튼을 눌러 `ok: true` 응답을 확인한 뒤 저장합니다.

---

## 지원 엔드포인트 요약

### GET (`doGet`)
- `?action=ping&token=...` — 연결 상태 및 시트·폴더 메타 확인
- `?action=loadAll&token=...` — 8개 시트를 읽어 JSON(`units`, `themes`, `recommendations`, `edges`, `standards`, `concepts`, `sources`)으로 무손실 복원
- `?action=listFolderFiles&folderId=...&token=...` — 특정 드라이브 폴더 내 파일 목록 조회
- `?action=listOutputs&token=...` — `04_수업_산출물_및_활동지` 하위(1학기/2학기/공통_양식) 전체 산출물 목록 조회

### POST (`doPost`, `Content-Type: text/plain;charset=utf-8` JSON 바디)
CORS preflight를 피하기 위해 클라이언트는 `Content-Type: text/plain;charset=utf-8`로 JSON 문자열을 전송합니다.
- `{ token, action: "saveFile", fileName, payload }` — 단일 데이터 키(`units` / `themes` / `recommendations` / `edges` / `concepts` / `standards`)에 대응하는 시트 반영
- `{ token, action: "saveAll", data: { units, themes, recommendations, edges, concepts, standards } }` — 변경된 전체 상태를 8개 시트에 반영 (`payload` 키도 호환)
- `{ token, action: "createProjectFolder", themeId, title, semester }` — 1학기/2학기 하위 폴더에 프로젝트 전용 폴더 자동 생성(이미 있으면 재사용) 후 `03_프로젝트_재구성` 시트 행의 `전용폴더ID`·`전용폴더URL` 컬럼 자동 업데이트 (`projectId` 키도 호환)
- `{ token, action: "uploadDriveFile", folderId, fileName, mimeType, contentBase64 | contentText }` — 산출물 파일 드라이브 업로드/저장
