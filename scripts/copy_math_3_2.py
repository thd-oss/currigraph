"""
2026 배곧라온/교과서/수학/2학기 의 3-2 수학 교과서·수학익힘·지도서·공통 PDF 23종을
CurriGraph_교육과정_재구성/02_3학년_교과서_모음/02_수학/3-2 폴더로 복사(gdrive mutate cp)하고,
data/sources.json의 수학 항목을 'complete'로 갱신한다. (원본 이동·수정 금지)

실행: python3 -u scripts/copy_math_3_2.py
"""
import json
import re
import subprocess
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCES_PATH = ROOT_DIR / "data" / "sources.json"

MATH_COLLECTION_FOLDER_ID = "1oMlM5B9KJbBf3FgF0Nq57QV7sMVCWTLT"
TARGET_SUBFOLDER_NAME = "3-2"

BACKOFF_DELAYS = [8, 15, 25, 40, 60, 60]
REQUEST_GAP_SEC = 1.0

FILES_TO_COPY = [
    # 1단원: 곱셈
    {"id": "1G3xUAkD-in0C_zTW9ckWNDtZGE6pYmRn", "name": "(3-2-1)수학.pdf", "unitLabel": "1단원 곱셈 교과서"},
    {"id": "1rX4W-XovdTRrUWLYk1Y4Iolj4sZRv7bn", "name": "(3-2-1)수학익힘.pdf", "unitLabel": "1단원 곱셈 수학익힘"},
    {"id": "1vdu4JO5InYDsCWyXhjfsYCFdma2jkL03", "name": "(3-2-1)수학지도서.pdf", "unitLabel": "1단원 곱셈 지도서"},
    # 2단원: 나눗셈
    {"id": "1JkH0P3beTtGzJjG4jnc7tO5MhZdiuCr0", "name": "(3-2-2)수학.pdf", "unitLabel": "2단원 나눗셈 교과서"},
    {"id": "1kHzsIOxi8-AFpdb1ENjIK5sReUy-rUrE", "name": "(3-2-2)수학익힘.pdf", "unitLabel": "2단원 나눗셈 수학익힘"},
    {"id": "1zrZEQuSCYj1rmlwtuGSTxKFZl3UlT3an", "name": "(3-2-2)수학지도서.pdf", "unitLabel": "2단원 나눗셈 지도서"},
    # 3단원: 원
    {"id": "1wH5717KGgkH0sz4Emp25U1f-557B_NIH", "name": "(3-2-3)수학.pdf", "unitLabel": "3단원 원 교과서"},
    {"id": "1KQFN9Euw61qaN75UidCauREvQ1WViI08", "name": "(3-2-3)수학익힘.pdf", "unitLabel": "3단원 원 수학익힘"},
    {"id": "1p3BwrtdJLPBhgP1MNZ1HdL2dpLMBXYrI", "name": "(3-2-3)수학지도서.pdf", "unitLabel": "3단원 원 지도서"},
    # 4단원: 분수
    {"id": "1B_28BkHxiBJ-oQOUWY2nX6OBd7gKSLiZ", "name": "(3-2-4)수학.pdf", "unitLabel": "4단원 분수 교과서"},
    {"id": "1_VpbKCLeVMnYPQE_SWfc0Nf_54bWZQMX", "name": "(3-2-4)수학익힘.pdf", "unitLabel": "4단원 분수 수학익힘"},
    {"id": "1b9yZA_7QJkveL8cLiX8rjlug3AXUXunR", "name": "(3-2-4)수학지도서.pdf", "unitLabel": "4단원 분수 지도서"},
    # 5단원: 들이와 무게
    {"id": "1AeRoKvysRv39nmaqDQexA6VwfdZnH9Mi", "name": "(3-2-5)수학.pdf", "unitLabel": "5단원 들이와 무게 교과서"},
    {"id": "1PxUO3uW6AYmmNdIDjMxtzrqHnYxDcJQ0", "name": "(3-2-5)수학익힘.pdf", "unitLabel": "5단원 들이와 무게 수학익힘"},
    {"id": "1pPjFF4E1csRXkbPYGHiBVW8QcpqFHhbd", "name": "(3-2-5)수학지도서.pdf", "unitLabel": "5단원 들이와 무게 지도서"},
    # 6단원: 그림그래프
    {"id": "1A00WTd8BoT0m_st5GnSCUm91_egKzGNr", "name": "(3-2-6)수학.pdf", "unitLabel": "6단원 그림그래프 교과서"},
    {"id": "1WAKK8o_qgP04I2_XjjWNP1Vwz38rwYc3", "name": "(3-2-6)수학익힘.pdf", "unitLabel": "6단원 그림그래프 수학익힘"},
    {"id": "1Gv1Yl6wjQjw0aDrPUsW_f4CvzTsE9TgX", "name": "(3-2-6)수학지도서.pdf", "unitLabel": "6단원 그림그래프 지도서"},
    # 공통 5종
    {"id": "1SDVdhkSzEpg8XOhkVFTIgwoSRtcQzAfV", "name": "(3-2)수학_준비물.pdf", "unitLabel": "공통 준비물"},
    {"id": "1237yg3wyTUF42rQ7CNsYj8yNTq-5DT9Q", "name": "(3-2)수학익힘_단원핵심개념.pdf", "unitLabel": "공통 수학익힘 단원핵심개념"},
    {"id": "1_X3jW3ikKQn4VdrICECmqRTsVMnu06GD", "name": "(3-2)수학익힘_정답과풀이.pdf", "unitLabel": "공통 수학익힘 정답과풀이"},
    {"id": "1kpz06rzCAmTrI4ghlFjT7u3zWcDRAZVx", "name": "(3-2)수학지도서_총론.pdf", "unitLabel": "공통 지도서 총론"},
    {"id": "1kJsCTPUIQCfivEIbCULP8smu9Cyv6uiy", "name": "(3-2)수학지도서부록_정답과풀이.pdf", "unitLabel": "공통 지도서 부록 정답과풀이"},
]

MAIN_TEXTBOOKS = [
    ("(3-2-1)수학.pdf", "3-2 1단원 곱셈 교과서 (복사본)"),
    ("(3-2-2)수학.pdf", "3-2 2단원 나눗셈 교과서 (복사본)"),
    ("(3-2-3)수학.pdf", "3-2 3단원 원 교과서 (복사본)"),
    ("(3-2-4)수학.pdf", "3-2 4단원 분수 교과서 (복사본)"),
    ("(3-2-5)수학.pdf", "3-2 5단원 들이와 무게 교과서 (복사본)"),
    ("(3-2-6)수학.pdf", "3-2 6단원 그림그래프 교과서 (복사본)"),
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
        if any(k in err for k in ("violates the current security policy", "insufficientPermissions", "needs authentication", "storageQuotaExceeded")):
            print(f"[FATAL] {' '.join(args)}\n{err}", file=sys.stderr)
            sys.exit(2)

        if any(k in err for k in ("RATE_LIMIT_EXCEEDED", "rateLimitExceeded", "Quota exceeded")):
            if attempt < len(BACKOFF_DELAYS):
                wait = BACKOFF_DELAYS[attempt]
                print(f"[RATE_LIMIT] 재시도 {attempt + 1}/{len(BACKOFF_DELAYS)} ({wait}s 대기): {' '.join(args[:4])}", flush=True)
                time.sleep(wait)
                continue

        print(f"[ERROR] {' '.join(full_cmd)}\n{err}", file=sys.stderr)
        sys.exit(1)

    raise RuntimeError(f"최대 재시도 초과: {' '.join(full_cmd)}")


def extract_id(raw: str) -> str | None:
    m = re.search(r"\b([a-zA-Z0-9_-]{25,})\b", raw or "")
    return m.group(1) if m else None


def list_folder(folder_id: str) -> list[dict]:
    res = run_gdrive(["readonly", "ls", folder_id, "--max", "100"])
    return res if isinstance(res, list) else []


def ensure_subfolder(name: str, parent_id: str) -> str:
    for it in list_folder(parent_id):
        if it.get("mimeType") == "application/vnd.google-apps.folder" and norm(it.get("name")) == norm(name):
            print(f"[EXIST FOLDER] {name} -> {it['id']}", flush=True)
            return it["id"]
    raw = run_gdrive(["mutate", "mkdir", name, "--parent", parent_id], expect_json=False)
    fid = extract_id(raw)
    if not fid:
        for it in list_folder(parent_id):
            if it.get("mimeType") == "application/vnd.google-apps.folder" and norm(it.get("name")) == norm(name):
                print(f"[MKDIR] {name} -> {it['id']}", flush=True)
                return it["id"]
        raise RuntimeError(f"폴더 ID 확인 실패: {name} ({raw})")
    print(f"[MKDIR] {name} -> {fid}", flush=True)
    return fid


def main():
    folder_id = ensure_subfolder(TARGET_SUBFOLDER_NAME, MATH_COLLECTION_FOLDER_ID)
    existing = {norm(it.get("name")): it for it in list_folder(folder_id)}

    for idx, f in enumerate(FILES_TO_COPY, 1):
        fname = norm(f["name"])
        if fname in existing:
            print(f"[{idx:02d}/{len(FILES_TO_COPY)}] [EXIST] {fname} -> {existing[fname]['id']}", flush=True)
            continue
        raw = run_gdrive(["mutate", "cp", f["id"], f["name"], "--parent", folder_id], expect_json=False)
        print(f"[{idx:02d}/{len(FILES_TO_COPY)}] [COPY]  {fname} -> {extract_id(raw) or raw}", flush=True)

    # 복사된 실제 ID 최종 확인
    final_items = list_folder(folder_id)
    final_by_name = {norm(it.get("name")): it for it in final_items}
    print(f"\n[VERIFY] 02_수학/3-2 폴더 내 파일 수: {len(final_items)} / 예상 {len(FILES_TO_COPY)}", flush=True)

    missing_copies = [f["name"] for f in FILES_TO_COPY if norm(f["name"]) not in final_by_name]
    if missing_copies:
        print(f"[ERROR] 복사 누락 파일: {missing_copies}", file=sys.stderr)
        sys.exit(1)

    # data/sources.json 원자적 갱신
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    sources["updatedAt"] = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")

    for col in sources.get("textbookCollections", []):
        if col.get("subject") != "수학":
            continue
        col["status"] = "complete"
        col["coverage"] = "3-1 · 3-2 완비 (3-1 동아출판 합본·단원별 + 3-2 1~6단원 교과서·수학익힘·지도서·공통 PDF 복사본)"

        # 기존 3-1 항목만 유지하고 3-2 항목은 재작성(멱등성 보장)
        kept_items = [it for it in col.get("items", []) if it.get("semester") != "3-2"]
        kept_items.append({
            "name": "3-2",
            "kind": "folder",
            "semester": "3-2",
            "targetId": folder_id,
            "url": f"https://drive.google.com/drive/folders/{folder_id}",
            "note": f"1~6단원 교과서·수학익힘·지도서 + 공통 PDF 총 {len(final_items)}종 복사본",
        })
        for tb_name, tb_note in MAIN_TEXTBOOKS:
            copied = final_by_name[norm(tb_name)]
            kept_items.append({
                "name": tb_name,
                "kind": "file",
                "semester": "3-2",
                "targetId": copied["id"],
                "url": f"https://drive.google.com/file/d/{copied['id']}/view",
                "note": tb_note,
            })
        col["items"] = kept_items

    sources["missingTextbooks"] = [
        m for m in sources.get("missingTextbooks", []) if m.get("subject") != "수학"
    ]

    tmp_path = SOURCES_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(SOURCES_PATH)

    print(f"[DONE] data/sources.json 갱신 완료 -> 수학 status=complete, missingTextbooks={len(sources['missingTextbooks'])}건", flush=True)
    print(f"[FOLDER_URL] https://drive.google.com/drive/folders/{folder_id}", flush=True)


if __name__ == "__main__":
    main()
