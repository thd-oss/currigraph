"""
Google Drive 허브(CurriGraph_교육과정_재구성/02_3학년_교과서_모음/)의 실제 상태를
읽기 전용으로 조회하여 data/sources.json의 textbookCollections / missingTextbooks를
동적으로 최신화한다. (드라이브 쓰기·이동·삭제 절대 수행 안 함)

실행: python3 -u scripts/sync_sources_from_drive.py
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

BACKOFF_DELAYS = [8, 15, 25, 40, 60, 60]
REQUEST_GAP_SEC = 1.0

FOLDER_MIME = "application/vnd.google-apps.folder"
SHORTCUT_MIME = "application/vnd.google-apps.shortcut"
FORBIDDEN_RE = re.compile(r"지도서|교사용|선생님|정답과풀이|연간지도계획")

ALL_SUBJECTS = ["국어", "수학", "사회", "과학", "도덕", "음악", "미술", "체육", "영어"]
TWO_SEMESTER_SUBJECTS = {"국어", "수학", "사회", "과학"}

EXISTING_NOTES = {
    "국어3-1가_나_교과서": ("3-1", "교과서 1~6단원·독서·매체·붙임 PDF (10종)"),
    "국어활동3-1": ("3-1", "국어활동 1~6단원·글씨쓰기 PDF (7종)"),
    "국어3-2가_나_교과서": ("3-2", "교과서 1~6단원·독서·매체·붙임 PDF (10종)"),
    "국어활동3-2": ("3-2", "국어활동 1~6단원·글씨쓰기·붙임 PDF (8종)"),
    "(동아출판) 22개정_초등_수학 3-1 PDF.pdf": ("3-1", "3-1 교과서 전체 합본"),
    "(동아출판) 22개정_초등_수학익힘 3-1 PDF.pdf": ("3-1", "3-1 수학익힘 전체 합본"),
    "(3-2-1)수학.pdf": ("3-2", "3-2 1단원 곱셈 교과서"),
    "(3-2-2)수학.pdf": ("3-2", "3-2 2단원 나눗셈 교과서"),
    "(3-2-3)수학.pdf": ("3-2", "3-2 3단원 원 교과서"),
    "(3-2-4)수학.pdf": ("3-2", "3-2 4단원 분수 교과서"),
    "(3-2-5)수학.pdf": ("3-2", "3-2 5단원 들이와 무게 교과서"),
    "(3-2-6)수학.pdf": ("3-2", "3-2 6단원 그림그래프 교과서"),
    "[사회]3-1_1_교과서.pdf": ("3-1", "3-1 1단원 학생 교과서"),
    "[사회]3-1_2_교과서.pdf": ("3-1", "3-1 2단원 학생 교과서"),
    "사회 3-1_활동자료.pdf": ("3-1", "3-1 학생 활동자료"),
    "2026 우리 고장 시흥.pptx": ("3-1", "지역화 교과서 (시흥)"),
    "[과학]3-1-0_교과서.pdf": ("3-1", "3-1 탐구열기 교과서"),
    "도덕": ("3학년 전체", "1~8단원 차시별 학생 교과서 PDF (32종)"),
    "도덕3_1_교과서.pdf": ("3-1", "1단원 합본 PDF"),
}

MISSING_DEFAULT_NOTES = {
    "미술": "교과서 PDF 미보유 (수업자료만 존재)",
    "체육": "교과서 PDF 미보유 (수업자료만 존재)",
    "영어": "교과서 PDF 미보유",
}

SEMESTER_ORDER = {"3-1": 0, "3-2": 1, "3학년 전체": 2}


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s or "")


def drive_url(item_id: str, kind: str) -> str:
    if kind == "folder":
        return f"https://drive.google.com/drive/folders/{item_id}"
    return f"https://drive.google.com/file/d/{item_id}/view"


def gdrive_ls(folder_id: str) -> list[dict]:
    cmd = ["gdrive", "readonly", "ls", folder_id, "--max", "100", "--json"]
    for attempt in range(len(BACKOFF_DELAYS) + 1):
        time.sleep(REQUEST_GAP_SEC)
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode == 0:
            out = p.stdout.strip()
            if not out:
                return []
            data = json.loads(out)
            return data.get("files", []) if isinstance(data, dict) else (data or [])

        err = (p.stderr or "") + "\n" + (p.stdout or "")
        if any(k in err for k in ("violates the current security policy", "insufficientPermissions", "needs authentication")):
            print(f"[FATAL] gdrive ls {folder_id}\n{err}", file=sys.stderr)
            sys.exit(2)

        if any(k in err for k in ("RATE_LIMIT_EXCEEDED", "rateLimitExceeded", "Quota exceeded")):
            if attempt < len(BACKOFF_DELAYS):
                wait = BACKOFF_DELAYS[attempt]
                print(f"[RATE_LIMIT] 재시도 {attempt + 1}/{len(BACKOFF_DELAYS)} ({wait}s 대기): ls {folder_id}", flush=True)
                time.sleep(wait)
                continue

        print(f"[ERROR] {' '.join(cmd)}\n{err}", file=sys.stderr)
        sys.exit(1)

    raise RuntimeError(f"최대 재시도 초과: ls {folder_id}")


def resolve_item(raw: dict) -> dict:
    mime = raw.get("mimeType", "")
    if mime == SHORTCUT_MIME:
        sd = raw.get("shortcutDetails") or {}
        target_id = sd.get("targetId") or raw["id"]
        target_mime = sd.get("targetMimeType", "")
        kind = "folder" if target_mime == FOLDER_MIME else "file"
        is_real_folder = False
    else:
        target_id = raw["id"]
        kind = "folder" if mime == FOLDER_MIME else "file"
        is_real_folder = kind == "folder"

    return {
        "name": norm(raw.get("name")),
        "kind": kind,
        "targetId": target_id,
        "url": drive_url(target_id, kind),
        "isRealFolder": is_real_folder,
    }


def infer_semester(subject: str, name: str) -> str:
    if name in EXISTING_NOTES:
        return EXISTING_NOTES[name][0]
    if subject not in TWO_SEMESTER_SUBJECTS:
        return "3학년 전체"
    if re.search(r"(?:^|[^0-9])3[-_]1(?:[^0-9]|$)", name):
        return "3-1"
    if re.search(r"(?:^|[^0-9])3[-_]2(?:[^0-9]|$)", name):
        return "3-2"
    return "3학년 전체"


def infer_note(subject: str, name: str, kind: str, semester: str) -> str:
    if name in EXISTING_NOTES:
        return EXISTING_NOTES[name][1]

    # 사회: 3_2_사회_1_교과서 (1).pdf 등
    m = re.search(r"사회[_-](\d+)[_-]교과서", name)
    if subject == "사회" and m:
        return f"{semester} {m.group(1)}단원 학생 교과서"

    # 과학: [과학]3-1-1_교과서.pdf, 3_2_과학_1_과학.pdf, 3_2_과학_1_실험관찰.pdf
    m = re.search(r"3[-_]\d[-_](\d+)[_-](교과서|실험관찰)", name)
    if subject == "과학" and m:
        unit_no, label = m.group(1), m.group(2)
        if unit_no == "0":
            return f"{semester} 탐구열기 {label}"
        return f"{semester} {unit_no}단원 {label}"

    m = re.search(r"과학[_-](\d+)[_-](과학|교과서|실험관찰)", name)
    if subject == "과학" and m:
        unit_no = m.group(1)
        label = "교과서" if m.group(2) in ("과학", "교과서") else "실험관찰"
        return f"{semester} {unit_no}단원 {label}"

    # 음악: [음악]3_1_교과서.pdf
    m = re.search(r"음악\]?3[_-](\d+)[_-]교과서", name)
    if subject == "음악" and m:
        return f"{m.group(1)}단원 교과서"

    # 일반 폴백
    m = re.search(r"(\d+)(?:단원)?", name)
    if "실험관찰" in name:
        return f"{semester} 실험관찰"
    if "활동자료" in name:
        return f"{semester} 학생 활동자료"
    if "익힘" in name:
        return f"{semester} 익힘책"
    if "지역화" in name or "우리 고장" in name:
        return f"{semester} 지역화 교과서"
    if kind == "folder":
        return f"{semester} 폴더"
    if m and "교과서" in name:
        return f"{semester} 교과서"
    return f"{semester} 학생용 자료"


def sort_key(item: dict) -> tuple:
    sem_rank = SEMESTER_ORDER.get(item["semester"], 3)
    name = item["name"]
    # 사회·과학·국어 등 자연스러운 정렬
    nums = [int(x) for x in re.findall(r"\d+", name)]
    is_special = 1 if ("활동자료" in name or "시흥" in name or "준비물" in name) else 0
    is_obs = 1 if "실험관찰" in name else 0
    # 과학은 단원별(교과서 -> 실험관찰)로 묶고, 사회는 1단원 -> 2단원 -> 활동자료 -> 지역화 순
    return (sem_rank, is_special, nums[:3], is_obs, name)


def build_coverage(subject: str, status: str, items: list[dict], has_31: bool, has_32: bool) -> str:
    if subject == "국어" and status == "complete":
        return "3-1 · 3-2 완비 (학생용 교과서·국어활동 PDF 전용)"
    if subject == "수학" and status == "complete":
        return "3-1 · 3-2 완비 (학생용 교과서·수학익힘·준비물·단원핵심개념 전용)"
    if subject == "도덕":
        return "3학년 1~8단원 학생용 교과서 완비 (32종 + 1단원 합본)"
    if subject == "음악":
        return f"3학년 1~{len(items)}단원 학생용 교과서 완비 ({len(items)}종)"

    if subject == "사회":
        tb_cnt = sum(1 for it in items if "교과서" in it["name"])
        extras = []
        if any("활동자료" in it["name"] for it in items):
            extras.append("활동자료")
        if any("시흥" in it["name"] or "지역화" in it["note"] for it in items):
            extras.append("지역화 교과서")
        detail = " · ".join([f"학생용 교과서 {tb_cnt}종"] + extras)
        if status == "complete":
            return f"3-1 · 3-2 완비 ({detail})"
        have = "3-1" if has_31 else "3-2"
        miss = "3-2" if has_31 else "3-1"
        return f"{have} 완비 ({detail}) / {miss} 미보유"

    if subject == "과학":
        tb_cnt = sum(1 for it in items if "실험관찰" not in it["name"])
        obs_cnt = sum(1 for it in items if "실험관찰" in it["name"])
        parts = [f"학생용 교과서 {tb_cnt}종"]
        if obs_cnt:
            parts.append(f"실험관찰 {obs_cnt}종")
        detail = " · ".join(parts)
        if status == "complete":
            return f"3-1 · 3-2 완비 ({detail})"
        have = "3-1" if has_31 else "3-2"
        miss = "3-2" if has_31 else "3-1"
        return f"{have} 완비 ({detail}) / {miss} 미보유"

    if subject in TWO_SEMESTER_SUBJECTS:
        if status == "complete":
            return f"3-1 · 3-2 완비 ({len(items)}종)"
        have = "3-1" if has_31 else "3-2"
        miss = "3-2" if has_31 else "3-1"
        return f"{have} 보유 ({len(items)}종) / {miss} 미보유"

    return f"3학년 학생용 교과서 완비 ({len(items)}종)"


def process_math_folder(folder_id: str, raw_children: list[dict], forbidden_hits: list[tuple[str, str]]) -> list[dict]:
    items: list[dict] = []
    sub_main_books: list[dict] = []

    for raw in raw_children:
        r = resolve_item(raw)
        if FORBIDDEN_RE.search(r["name"]):
            forbidden_hits.append(("수학", r["name"]))
            continue

        if r["isRealFolder"]:
            sub_raw = gdrive_ls(r["targetId"])
            clean_sub = []
            for sraw in sub_raw:
                sr = resolve_item(sraw)
                if FORBIDDEN_RE.search(sr["name"]):
                    forbidden_hits.append((f"수학/{r['name']}", sr["name"]))
                    continue
                clean_sub.append(sr)

            if r["name"] == "3-1_단원별":
                items.append({
                    "name": r["name"],
                    "kind": "folder",
                    "semester": "3-1",
                    "targetId": r["targetId"],
                    "url": r["url"],
                    "note": f"1~6단원 학생용 교과서·수학익힘 PDF ({len(clean_sub)}종)",
                })
            elif r["name"] == "3-2":
                items.append({
                    "name": r["name"],
                    "kind": "folder",
                    "semester": "3-2",
                    "targetId": r["targetId"],
                    "url": r["url"],
                    "note": f"1~6단원 교과서·수학익힘 + 준비물·단원핵심개념 ({len(clean_sub)}종)",
                })
                for sr in sorted(clean_sub, key=lambda x: x["name"]):
                    if re.fullmatch(r"\(3-2-\d+\)수학\.pdf", sr["name"]):
                        sem = infer_semester("수학", sr["name"])
                        sub_main_books.append({
                            "name": sr["name"],
                            "kind": sr["kind"],
                            "semester": sem,
                            "targetId": sr["targetId"],
                            "url": sr["url"],
                            "note": infer_note("수학", sr["name"], sr["kind"], sem),
                        })
            else:
                sem = infer_semester("수학", r["name"])
                items.append({
                    "name": r["name"],
                    "kind": "folder",
                    "semester": sem,
                    "targetId": r["targetId"],
                    "url": r["url"],
                    "note": f"{sem} 학생용 자료 ({len(clean_sub)}종)",
                })
        else:
            sem = infer_semester("수학", r["name"])
            items.append({
                "name": r["name"],
                "kind": r["kind"],
                "semester": sem,
                "targetId": r["targetId"],
                "url": r["url"],
                "note": infer_note("수학", r["name"], r["kind"], sem),
            })

    # 기존 data/sources.json 정렬: 3-1 합본 파일들 -> 3-1_단원별 폴더 -> 3-2 폴더 -> (3-2-n)수학.pdf
    def math_order(it: dict) -> tuple:
        if it["semester"] == "3-1" and it["kind"] == "file":
            return (0, it["name"])
        if it["name"] == "3-1_단원별":
            return (1, it["name"])
        if it["name"] == "3-2":
            return (2, it["name"])
        return (3, it["name"])

    items.sort(key=math_order)
    items.extend(sub_main_books)
    return items


def main():
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    tb_root_id = sources["driveFolders"]["textbooks"]["id"]

    print(f"[SCAN] 02_3학년_교과서_모음 ({tb_root_id})", flush=True)
    top_entries = gdrive_ls(tb_root_id)

    subject_folders: list[tuple[int, str, str]] = []
    for entry in top_entries:
        if entry.get("mimeType") != FOLDER_MIME:
            continue
        name = norm(entry.get("name"))
        m = re.match(r"^(\d+)_(.+)$", name)
        if not m:
            print(f"[SKIP] 규칙 외 폴더: {name} ({entry.get('id')})", flush=True)
            continue
        subject_folders.append((int(m.group(1)), m.group(2), entry["id"]))

    subject_folders.sort(key=lambda x: x[0])

    collections: list[dict] = []
    missing_textbooks: list[dict] = []
    forbidden_hits: list[tuple[str, str]] = []
    seen_subjects: set[str] = set()

    for _order, subject, folder_id in subject_folders:
        seen_subjects.add(subject)
        raw_children = gdrive_ls(folder_id)

        if subject == "수학":
            items = process_math_folder(folder_id, raw_children, forbidden_hits)
        else:
            items = []
            for raw in raw_children:
                r = resolve_item(raw)
                if FORBIDDEN_RE.search(r["name"]):
                    forbidden_hits.append((subject, r["name"]))
                    continue
                sem = infer_semester(subject, r["name"])
                items.append({
                    "name": r["name"],
                    "kind": r["kind"],
                    "semester": sem,
                    "targetId": r["targetId"],
                    "url": r["url"],
                    "note": infer_note(subject, r["name"], r["kind"], sem),
                })
            # 국어는 기존 순서(교과서 -> 국어활동) 유지, 나머지는 학기·단원·유형 순
            if subject == "국어":
                items.sort(key=lambda it: (SEMESTER_ORDER.get(it["semester"], 3), 1 if "활동" in it["name"] else 0, it["name"]))
            else:
                items.sort(key=sort_key)

        has_31 = any(it["semester"] == "3-1" for it in items)
        has_32 = any(it["semester"] == "3-2" for it in items)

        if subject in TWO_SEMESTER_SUBJECTS:
            status = "complete" if (has_31 and has_32) else "partial"
            if not has_31 and not has_32:
                missing_textbooks.append({
                    "subject": subject,
                    "scope": "3학년 전체",
                    "note": "교과서 PDF 미보유",
                })
            elif not has_31:
                missing_textbooks.append({
                    "subject": subject,
                    "scope": "3-1",
                    "note": "3-2만 보유, 3-1 미보유",
                })
            elif not has_32:
                missing_textbooks.append({
                    "subject": subject,
                    "scope": "3-2",
                    "note": "3-1만 보유, 3-2 미보유",
                })
        else:
            status = "complete" if items else "partial"
            if not items:
                missing_textbooks.append({
                    "subject": subject,
                    "scope": "3학년 전체",
                    "note": MISSING_DEFAULT_NOTES.get(subject, "교과서 PDF 미보유"),
                })

        coverage = build_coverage(subject, status, items, has_31, has_32)
        collections.append({
            "subject": subject,
            "status": status,
            "coverage": coverage,
            "driveFolderId": folder_id,
            "driveFolderUrl": drive_url(folder_id, "folder"),
            "items": items,
        })
        print(f"[OK] {subject}: status={status}, items={len(items)} | {coverage}", flush=True)

    for subject in ALL_SUBJECTS:
        if subject not in seen_subjects:
            missing_textbooks.append({
                "subject": subject,
                "scope": "3학년 전체",
                "note": MISSING_DEFAULT_NOTES.get(subject, "교과서 PDF 미보유"),
            })

    if forbidden_hits:
        print(f"[WARN] 금지 키워드 항목 발견(목록 제외됨): {forbidden_hits}", flush=True)
    else:
        print("[CHECK] 금지 키워드 항목: 0건", flush=True)

    # 기존 curriculumDocs, driveFolders, driveAccount 보존하고 교과서 현황만 갱신
    sources["updatedAt"] = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    sources["textbookCollections"] = collections
    sources["missingTextbooks"] = missing_textbooks

    # 메모리에서 JSON 직렬화 및 기본 스키마 검증
    serialized = json.dumps(sources, ensure_ascii=False, indent=2) + "\n"
    parsed_check = json.loads(serialized)
    assert len(parsed_check["curriculumDocs"]) == 15, "curriculumDocs 개수 이상"

    # macOS chokidar 'change' 이벤트 안정 트리거를 위해 직접 덮어쓰기
    SOURCES_PATH.write_text(serialized, encoding="utf-8")
    print(f"\n[DONE] data/sources.json 갱신 완료 -> 교과 {len(collections)}개, 미보유 {len(missing_textbooks)}건", flush=True)
    for m in missing_textbooks:
        print(f"  - 미보유: {m['subject']} · {m['scope']} ({m['note']})", flush=True)


if __name__ == "__main__":
    main()
