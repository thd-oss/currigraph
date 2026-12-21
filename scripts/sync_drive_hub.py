"""
Google Drive에 CurriGraph 통합 허브 폴더를 생성하고:
1) raw_docs/curriculum_2022/의 현행 2022 개정 교육과정 원문 PDF 15종 업로드
2) 드라이브 내 기존 3학년 교과서/지도서를 원본 이동 없이 바로가기(create-shortcut)로 수집
3) 결과 메타데이터를 data/sources.json에 저장

RATE_LIMIT_EXCEEDED 발생 시 지수 백오프(8s -> 15s -> 25s -> 40s -> 60s -> 60s)로 자동 재시도한다.
실행: python3 scripts/sync_drive_hub.py
"""
import json
import subprocess
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
CURR_DIR = ROOT_DIR / "raw_docs" / "curriculum_2022"
MANIFEST_PATH = CURR_DIR / "_manifest.json"
SOURCES_PATH = ROOT_DIR / "data" / "sources.json"
STATE_PATH = CURR_DIR / "_drive_sync_state.json"

BACKOFF_DELAYS = [8, 15, 25, 40, 60, 60]
REQUEST_GAP_SEC = 1.0

TEXTBOOK_COLLECTION_SPEC = [
    {
        "subject": "국어",
        "folderName": "01_국어",
        "status": "complete",
        "coverage": "3-1 · 3-2 완비 (교과서·국어활동 + 3-2 지도서 일부)",
        "items": [
            {
                "id": "1Y7RiW4zXs6YwCNW5Eb_a0RKnDoQ8V56w",
                "name": "국어3-1가_나",
                "kind": "folder",
                "semester": "3-1",
                "note": "교과서 1~6단원·독서·매체·붙임 (10종)",
            },
            {
                "id": "1lfyieZWXZ17pPWJiqCVXVFt_35rF0xx-",
                "name": "국어활동3-1",
                "kind": "folder",
                "semester": "3-1",
                "note": "국어활동 1~6단원·글씨쓰기 (7종)",
            },
            {
                "id": "1E-y2nWzgRmJX4ptb5MIa4JHJfgq1spme",
                "name": "국어3-2가_나",
                "kind": "folder",
                "semester": "3-2",
                "note": "교과서 1~6단원·독서·매체·붙임 (10종)",
            },
            {
                "id": "1o-4GZH0A756m9SGBQyrcmqvuxkAX03h7",
                "name": "국어활동3-2",
                "kind": "folder",
                "semester": "3-2",
                "note": "국어활동 1~6단원·글씨쓰기·붙임 (8종)",
            },
            {
                "id": "1XpSnqczi9nOvTEQX-EQ8QCdl0kIxipcr",
                "name": "국어3-2지도서_2_6.pdf",
                "kind": "file",
                "semester": "3-2",
                "note": "국어 3-2 지도서 6단원",
            },
        ],
    },
    {
        "subject": "수학",
        "folderName": "02_수학",
        "status": "partial",
        "coverage": "3-1 완비 (동아출판 합본 + 단원별 교과서·선생님용·지도서·수학익힘) / 3-2 미보유",
        "items": [
            {
                "id": "1vNKbcpsXww2FFXYx3Ne9RzriGKOyjCq6",
                "name": "(동아출판) 22개정_초등_수학 3-1 PDF.pdf",
                "kind": "file",
                "semester": "3-1",
                "note": "3-1 교과서 전체 합본",
            },
            {
                "id": "1LyKlSYp3hamm1_gJidEQX31LQoSKO7Vh",
                "name": "(동아출판) 22개정_초등 수학 선생님 교과서 3-1 PDF.pdf",
                "kind": "file",
                "semester": "3-1",
                "note": "3-1 선생님용 교과서 전체 합본",
            },
            {
                "id": "1fD_WptyeiQhfxPrVtAFpC1p0FVLoUtIe",
                "name": "(동아출판) 22개정_초등_수학익힘 3-1 PDF.pdf",
                "kind": "file",
                "semester": "3-1",
                "note": "3-1 수학익힘 전체 합본",
            },
            {
                "id": "1Ewm-NxiFsnn23HIoLN1ppsTC-VQ41S_L",
                "name": "(동아출판) 22개정_초등_수학 3-1_1.덧셈과뺄셈",
                "kind": "folder",
                "semester": "3-1",
                "note": "1단원 교과서·선생님용·지도서·익힘 (4종)",
            },
            {
                "id": "1tk9wY9baSEVvY3s50a8j--4nkAcoXFn3",
                "name": "(동아출판) 22개정_초등_수학 3-1_2.평면도형",
                "kind": "folder",
                "semester": "3-1",
                "note": "2단원 교과서·선생님용·지도서·익힘 (4종)",
            },
            {
                "id": "1QRxYacoDQ-uI_RR3egK437DouMif4qht",
                "name": "(동아출판) 22개정_초등_수학 3-1_3.나눗셈",
                "kind": "folder",
                "semester": "3-1",
                "note": "3단원 교과서·선생님용·지도서·익힘 (4종)",
            },
            {
                "id": "1Qbmh8O5oNNy2WPiquQaJlJCXcrBdr-dw",
                "name": "(동아출판) 22개정_초등_수학 3-1_4.곱셈",
                "kind": "folder",
                "semester": "3-1",
                "note": "4단원 교과서·선생님용·지도서·익힘 (4종)",
            },
            {
                "id": "1YfMMybQcEqOL3DjEGTw--LzB7ryqiGx8",
                "name": "(동아출판) 22개정_초등_수학 3-1_5.길이와시간",
                "kind": "folder",
                "semester": "3-1",
                "note": "5단원 교과서·선생님용·지도서·익힘 (4종)",
            },
            {
                "id": "1L08AJJrtbV34cYF0KtiFXYGwBQtR_TFK",
                "name": "(동아출판) 22개정_초등_수학 3-1_6.분수와소수",
                "kind": "folder",
                "semester": "3-1",
                "note": "6단원 교과서·선생님용·지도서·익힘 (4종)",
            },
        ],
    },
    {
        "subject": "사회",
        "folderName": "03_사회",
        "status": "partial",
        "coverage": "3-1 완비 (교과서·교사용·지도서·연간지도계획·지역화 교과서) / 3-2 지도서만 보유",
        "items": [
            {
                "id": "1HrykyTOGaUlGzPQWolAJQHK82vlD6rr4",
                "name": "사회",
                "kind": "folder",
                "semester": "3-1",
                "note": "3-1 1·2단원 교과서·교사용·지도서·연간지도계획·활동자료·2026 우리 고장 시흥",
            },
            {
                "id": "1gTq1AMMY_ODs9DHwV4EPTdkqTJnXMvcO",
                "name": "사회 3-2 지도서.pdf",
                "kind": "file",
                "semester": "3-2",
                "note": "3-2 지도서 (구 교육과정 여부 확인 필요)",
            },
        ],
    },
    {
        "subject": "과학",
        "folderName": "04_과학",
        "status": "partial",
        "coverage": "3-1 완비 (0~4단원 교과서·교사용·실험관찰·실관교사용·지도서 22종) / 3-2 미보유",
        "items": [
            {
                "id": "1d9JrijSHKJYBSjeNv4bauYoTcSrH3Qpu",
                "name": "과학",
                "kind": "folder",
                "semester": "3-1",
                "note": "3-1 0~4단원 교과서·교사용·실험관찰·실관교사용·지도서 (22종)",
            },
        ],
    },
    {
        "subject": "도덕",
        "folderName": "05_도덕",
        "status": "complete",
        "coverage": "3학년 1~8단원 전차시 교과서 완비 (32종 + 1단원 합본)",
        "items": [
            {
                "id": "1b8J1V-OGgUFOb4stDnF0jfsgZAL26hNm",
                "name": "도덕",
                "kind": "folder",
                "semester": "3학년 전체",
                "note": "1~8단원 차시별 교과서 PDF (32종)",
            },
            {
                "id": "1uAjq--5V5TGuyDNoA6-vBNMyiXhQGe5M",
                "name": "도덕3_1_교과서.pdf",
                "kind": "file",
                "semester": "3-1",
                "note": "1단원 합본 PDF",
            },
        ],
    },
    {
        "subject": "음악",
        "folderName": "06_음악",
        "status": "complete",
        "coverage": "3학년 1~4단원 교과서·지도서 완비 (8종)",
        "items": [
            {
                "id": "1niXFBFUEd9B8KZUn5nvgQPwasPAVr9fI",
                "name": "음악",
                "kind": "folder",
                "semester": "3학년 전체",
                "note": "1~4단원 교과서·지도서 PDF (8종)",
            },
        ],
    },
]

MISSING_TEXTBOOKS = [
    {"subject": "수학", "scope": "3-2", "note": "3-1(동아출판)만 보유, 3-2 미보유"},
    {"subject": "과학", "scope": "3-2", "note": "3-1(0~4단원)만 보유, 3-2 미보유"},
    {"subject": "사회", "scope": "3-2 학생 교과서", "note": "3-1 교과서·지도서 완비, 3-2는 지도서 1종만 보유"},
    {"subject": "미술", "scope": "3학년 전체", "note": "교과서 PDF 미보유 (수업자료만 존재)"},
    {"subject": "체육", "scope": "3학년 전체", "note": "교과서 PDF 미보유 (수업자료만 존재)"},
    {"subject": "영어", "scope": "3학년 전체", "note": "교과서 PDF 미보유"},
]


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s or "")


def run_gdrive(args: list[str], expect_json: bool = True):
    full_cmd = ["gdrive"] + args + (["--json"] if expect_json else [])
    for attempt in range(len(BACKOFF_DELAYS) + 1):
        time.sleep(REQUEST_GAP_SEC)
        p = subprocess.run(full_cmd, capture_output=True, text=True)
        if p.returncode == 0:
            out = p.stdout.strip()
            if not expect_json:
                return out
            if not out:
                return None
            try:
                return json.loads(out)
            except json.JSONDecodeError:
                return {"raw": out}

        err = (p.stderr or "") + "\n" + (p.stdout or "")
        # 보안 정책 / 권한 거부 시 즉시 중단
        if "violates the current security policy" in err or "insufficientPermissions" in err or "needs authentication" in err:
            print(f"[FATAL AUTH/POLICY] {' '.join(args)}\n{err}", file=sys.stderr)
            sys.exit(2)

        if "RATE_LIMIT_EXCEEDED" in err or "rateLimitExceeded" in err or "Quota exceeded" in err:
            if attempt < len(BACKOFF_DELAYS):
                wait = BACKOFF_DELAYS[attempt]
                print(f"[RATE_LIMIT] 재시도 {attempt + 1}/{len(BACKOFF_DELAYS)} ({wait}s 대기): {' '.join(args[:4])}", flush=True)
                time.sleep(wait)
                continue

        print(f"[ERROR] {' '.join(full_cmd)}\n{err}", file=sys.stderr)
        sys.exit(1)

    raise RuntimeError(f"최대 재시도 초과: {' '.join(full_cmd)}")


def list_folder(folder_id: str) -> list[dict]:
    res = run_gdrive(["readonly", "ls", folder_id, "--max", "200"])
    return res if isinstance(res, list) else []


def extract_id_from_res(res) -> str | None:
    if isinstance(res, dict):
        if res.get("id"):
            return res["id"]
        raw = res.get("raw", "")
        import re
        m = re.search(r'\b([a-zA-Z0-9_-]{25,})\b', raw)
        if m:
            return m.group(1)
    return None


def ensure_folder(name: str, parent_id: str | None = None) -> dict:
    if parent_id is None:
        found = run_gdrive(["readonly", "search", "--name-exact", name, "--type", "folder"])
        if isinstance(found, list):
            for f in found:
                if norm(f.get("name")) == norm(name):
                    print(f"[EXIST FOLDER] {name} -> {f['id']}", flush=True)
                    return f
        created = run_gdrive(["mutate", "mkdir", name], expect_json=False)
        fid = extract_id_from_res({"raw": created})
        if not fid:
            found2 = run_gdrive(["readonly", "search", "--name-exact", name, "--type", "folder"])
            if isinstance(found2, list) and found2:
                return found2[0]
            raise RuntimeError(f"폴더 ID 확인 실패: {name} ({created})")
        print(f"[MKDIR] {name} -> {fid}", flush=True)
        return {"id": fid, "name": name}

    items = list_folder(parent_id)
    for it in items:
        if it.get("mimeType") == "application/vnd.google-apps.folder" and norm(it.get("name")) == norm(name):
            print(f"[EXIST FOLDER] {name} -> {it['id']}", flush=True)
            return it
    created = run_gdrive(["mutate", "mkdir", name, "--parent", parent_id], expect_json=False)
    fid = extract_id_from_res({"raw": created})
    if not fid:
        for it in list_folder(parent_id):
            if it.get("mimeType") == "application/vnd.google-apps.folder" and norm(it.get("name")) == norm(name):
                print(f"[MKDIR] {name} -> {it['id']}", flush=True)
                return it
        raise RuntimeError(f"하위 폴더 ID 확인 실패: {name} ({created})")
    print(f"[MKDIR] {name} -> {fid}", flush=True)
    return {"id": fid, "name": name}


def drive_url(item_id: str, kind: str = "file") -> str:
    if kind == "folder":
        return f"https://drive.google.com/drive/folders/{item_id}"
    return f"https://drive.google.com/file/d/{item_id}/view"


def main():
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    # 1. 루트 및 하위 폴더 확보
    root_folder = ensure_folder("CurriGraph_교육과정_재구성", None)
    root_id = root_folder["id"]

    curr_folder = ensure_folder("01_현행_2022개정_교육과정_원문", root_id)
    curr_folder_id = curr_folder["id"]

    tb_folder = ensure_folder("02_3학년_교과서_모음", root_id)
    tb_folder_id = tb_folder["id"]

    # 2. 현행 2022 개정 교육과정 원문 PDF 15종 업로드 (중복 방지)
    existing_curr = {
        norm(it.get("name")): it
        for it in list_folder(curr_folder_id)
    }
    curriculum_docs = []
    for item in manifest:
        fname = item["fileName"]
        if norm(fname) in existing_curr:
            fid = existing_curr[norm(fname)]["id"]
            print(f"[EXIST FILE] {fname} -> {fid}", flush=True)
        else:
            local_path = ROOT_DIR / item["localPath"]
            uploaded = run_gdrive(["mutate", "upload", str(local_path), "--parent", curr_folder_id], expect_json=False)
            fid = extract_id_from_res({"raw": uploaded})
            if not fid:
                refreshed = {norm(it.get("name")): it for it in list_folder(curr_folder_id)}
                if norm(fname) in refreshed:
                    fid = refreshed[norm(fname)]["id"]
                else:
                    raise RuntimeError(f"업로드 파일 ID 확인 실패: {fname} ({uploaded})")
            print(f"[UPLOAD] {fname} -> {fid}", flush=True)

        curriculum_docs.append({
            "id": item["id"],
            "bookNo": item["bookNo"],
            "subject": item["subject"],
            "title": item["title"],
            "noticeNo": item["noticeNo"],
            "localPath": item["localPath"],
            "driveFileId": fid,
            "driveUrl": drive_url(fid, "file"),
            "sizeBytes": item["sizeBytes"],
            "standardCount": 0,
        })

    # 3. 3학년 교과서 6교과 하위 폴더 및 바로가기 생성 (원본 이동 금지)
    textbook_collections = []
    for spec in TEXTBOOK_COLLECTION_SPEC:
        sub_folder = ensure_folder(spec["folderName"], tb_folder_id)
        sub_id = sub_folder["id"]
        existing_items = list_folder(sub_id)
        existing_names = {norm(it.get("name")) for it in existing_items}
        existing_targets = {
            (it.get("shortcutDetails") or {}).get("targetId")
            for it in existing_items
            if it.get("shortcutDetails")
        }

        collected_items = []
        for entry in spec["items"]:
            tid = entry["id"]
            tname = entry["name"]
            if tid in existing_targets or norm(tname) in existing_names:
                print(f"[EXIST SHORTCUT] {spec['folderName']}/{tname}", flush=True)
            else:
                res = run_gdrive(["mutate", "create-shortcut", tid, sub_id], expect_json=False)
                print(f"[SHORTCUT] {spec['folderName']}/{tname} -> {extract_id_from_res({'raw': res}) or res}", flush=True)
            collected_items.append({
                "name": tname,
                "kind": entry["kind"],
                "semester": entry["semester"],
                "targetId": tid,
                "url": drive_url(tid, entry["kind"]),
                "note": entry["note"],
            })

        textbook_collections.append({
            "subject": spec["subject"],
            "status": spec["status"],
            "coverage": spec["coverage"],
            "driveFolderId": sub_id,
            "driveFolderUrl": drive_url(sub_id, "folder"),
            "items": collected_items,
        })

    sources = {
        "updatedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        "driveFolders": {
            "root": {
                "id": root_id,
                "name": "CurriGraph_교육과정_재구성",
                "url": drive_url(root_id, "folder"),
            },
            "curriculum": {
                "id": curr_folder_id,
                "name": "01_현행_2022개정_교육과정_원문",
                "url": drive_url(curr_folder_id, "folder"),
            },
            "textbooks": {
                "id": tb_folder_id,
                "name": "02_3학년_교과서_모음",
                "url": drive_url(tb_folder_id, "folder"),
            },
        },
        "curriculumDocs": curriculum_docs,
        "textbookCollections": textbook_collections,
        "missingTextbooks": MISSING_TEXTBOOKS,
    }

    SOURCES_PATH.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n[DONE] data/sources.json 저장 완료 (원문 {len(curriculum_docs)}종, 3학년 교과 {len(textbook_collections)}종)", flush=True)


if __name__ == "__main__":
    main()
