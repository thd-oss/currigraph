"""
CurriGraph_교육과정_재구성/02_3학년_교과서_모음/ 자료풀에서
지도서, 교사용교과서, 선생님용 교과서, 실관교사용, 정답과풀이, 연간지도계획, 영상/콘텐츠 폴더를
모두 제거(gdrive mutate trash)하고, 학생이 보는 교과서·보조교재(국어활동, 수학익힘, 실험관찰,
사회 활동자료·지역화 교과서)만 남기도록 정제한다.

※ 안전 원칙: 원본 학교 폴더(2026 배곧라온/교과서 등)의 파일은 절대 삭제·이동하지 않으며,
   trash는 반드시 아래 자료풀 폴더의 실제 직계 자식 ID로 확인된 항목에만 실행한다.
※ 실행: python3 -u scripts/prune_student_textbooks_only.py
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

FOLDERS = {
    "01_국어": "1kMXVtE7M_tZ1kQBee0ZEAWEYutlBGbo6",
    "02_수학": "1oMlM5B9KJbBf3FgF0Nq57QV7sMVCWTLT",
    "02_수학/3-2": "1wtAfJwKWUeBDENXDLOSFl3TfPiZrwBJp",
    "03_사회": "1JQ4qeIVYOv8NGbVCmRApBSMw-Q2V5pYq",
    "04_과학": "153dy6DspFcm66uh0ORw5XsNs5Lzm1u7R",
    "05_도덕": "1OMUo_UGlTj6cEr-IZBzkhy4LINBF5fur",
    "06_음악": "16c2XSTg2aQQYGiA6uWqxhs5yxanYQ6g4",
}

BACKOFF_DELAYS = [8, 15, 25, 40, 60, 60]
REQUEST_GAP_SEC = 1.0

# 1) 각 자료풀 폴더에서 제거할 직계 자식 ID
TRASH_BY_FOLDER = {
    "01_국어": [
        ("1cYxMLVvLtbgCzuZW3pqurlBNkYceY8zg", "국어3-2지도서_2_6.pdf"),
        ("1kcDKugd5rN8BLRhMGrVHyNt4i477gpOd", "국어3-1가_나"),
        ("1jgI_8Aspy6Uvn76DQNzlnkZnPsPKo9Fu", "국어3-2가_나"),
    ],
    "02_수학": [
        ("1aFNarOf8cH78dSIpNhzE7Iy1VCc0OxEZ", "(동아출판) 22개정_초등 수학 선생님 교과서 3-1 PDF.pdf"),
        ("1TynTAS4poUlD7nfaoTD-uEOTjskvPKKH", "(동아출판) 22개정_초등_수학 3-1_1.덧셈과뺄셈"),
        ("1DASOGA_4wGXCaj1DMl67b-mfLMgwxap1", "(동아출판) 22개정_초등_수학 3-1_2.평면도형"),
        ("1hJlWPG1K4MGZA0gkg6S0tKhO0QjGePZ9", "(동아출판) 22개정_초등_수학 3-1_3.나눗셈"),
        ("1FwoFV-Ue0pk7wnm4KTz2ZUZjLJre6cCF", "(동아출판) 22개정_초등_수학 3-1_4.곱셈"),
        ("1SO2SBW43EGP4VbBalr45o88iHeWivO7M", "(동아출판) 22개정_초등_수학 3-1_5.길이와시간"),
        ("1NmKluYrv6bofLHSHwCMPjmsIW4r6o_dX", "(동아출판) 22개정_초등_수학 3-1_6.분수와소수"),
    ],
    "02_수학/3-2": [
        ("1s3nVmkXmDiuylgMD62fd5F3cvbb0BNpI", "(3-2-1)수학지도서.pdf"),
        ("1MWHAV84Y-BWwp8BWMVpKYWVdkj7cxX3_", "(3-2-2)수학지도서.pdf"),
        ("1LNz3qwMp6cRPRhasrYQXcDmhKN7lnesg", "(3-2-3)수학지도서.pdf"),
        ("1ROW6oK-ttY_iCCIU_4ByPFopkGI6CJIu", "(3-2-4)수학지도서.pdf"),
        ("1NOPq9vX7D-Amd62s-NdV-TyDkHVc-ajh", "(3-2-5)수학지도서.pdf"),
        ("1_AUCd7LEGRFm6POL9hxDYXaz0_yYyaro", "(3-2-6)수학지도서.pdf"),
        ("1u1t4M_iKttjQHTYNaRo8B4jMhpvgCN1h", "(3-2)수학지도서_총론.pdf"),
        ("1SVRaOIy_XWnzr-YNxdqFteJ9j38tNF15", "(3-2)수학지도서부록_정답과풀이.pdf"),
        ("1I7d6e9mj6RqSq71R1Uw4eeHvtDnEUoX7", "(3-2)수학익힘_정답과풀이.pdf"),
    ],
    "03_사회": [
        ("1pt3VQ7gEWotBTd0buaaV8Kvg6xKkWfvQ", "사회"),
        ("1wtFoy5GcNnzOkeEBGL-vjs4SQ-fZBLwD", "사회 3-2 지도서.pdf"),
    ],
    "04_과학": [
        ("1dfpZOA6FwI99m5bPuAb3kaGp39YVgXE0", "과학"),
    ],
    "06_음악": [
        ("1j8x51DgvTju58mI33AdzKvwV58SJGGau", "음악"),
    ],
}

# 2) 새로 연결할 학생용 전용 바로가기 목록
MATH_3_1_UNIT_SHORTCUTS = [
    ("1D7VVKH--PZ-cUJ3zFpSIi2_WZv7yiObl", "(동아출판) 22개정_초등_수학 3-1_1단원 PDF.pdf"),
    ("1WMORWmwJS-cIhDl5rcvw6Y_isXrRPQd_", "(동아출판) 22개정_초등_수학익힘 3-1_1단원 PDF.pdf"),
    ("1B_fy1PKHL8nbkyi_6MfeN5o5jVdboeUY", "(동아출판) 22개정_초등_수학 3-1_2단원 PDF.pdf"),
    ("1XJZLwlX-Mhq6gjag0vzS1G0a3XdFfmx7", "(동아출판) 22개정_초등_수학익힘 3-1_2단원 PDF.pdf"),
    ("1TMbaPpTLTDt4UU3v-u1rJsLOXFbiYRwX", "(동아출판) 22개정_초등_수학 3-1_3단원 PDF.pdf"),
    ("1hmMQ75mW3pcR2Yi-cJjj9jE-oky-6D6U", "(동아출판) 22개정_초등_수학익힘 3-1_3단원 PDF.pdf"),
    ("1ilQ_xtoU_gTvD5FCZSmrQoXyRh6aGH4P", "(동아출판) 22개정_초등_수학 3-1_4단원 PDF.pdf"),
    ("15g5ZeAwCC_p-iCzB4yVFzOmyDZlzmCW9", "(동아출판) 22개정_초등_수학익힘 3-1_4단원 PDF.pdf"),
    ("1g4jxUYFVoTZ6yI7HMHsp62xejiaA-FXo", "(동아출판) 22개정_초등_수학 3-1_5단원 PDF.pdf"),
    ("16Z70-Yxi-M-PuqyAUlN3-3wLZseGpQwV", "(동아출판) 22개정_초등_수학익힘 3-1_5단원 PDF.pdf"),
    ("1B-tbNIG6fWjHw5uuKDOdZQPdYiQeZTpT", "(동아출판) 22개정_초등 수학 3-1_6단원 PDF.pdf"),
    ("1T4hNt_Z_YORXt8g2-c7eZnyd6Sw8aZHU", "(동아출판) 22개정_초등 수학익힘 3-1_6단원 PDF.pdf"),
]

SOC_SHORTCUTS = [
    ("1aWttMEfbwqz13k4vI_lJWKdUJPFJnAKE", "[사회]3-1_1_교과서.pdf", "3-1", "3-1 1단원 학생 교과서"),
    ("1fvu0GXqX6VI29xABFggZ1HUgY8WWKM--", "[사회]3-1_2_교과서.pdf", "3-1", "3-1 2단원 학생 교과서"),
    ("1DffDcK9LzMU4fD-X3nAUAayuOU8UMRxo", "사회 3-1_활동자료.pdf", "3-1", "3-1 학생 활동자료"),
    ("1kC9aSdry_5vMlR2Y-2bJYpnKWwmLw3As", "2026 우리 고장 시흥.pptx", "3-1", "지역화 교과서 (시흥)"),
]

SCI_SHORTCUTS = [
    ("1bhk9pjRf17YVpahGj-oM2-C1EpXseYbe", "[과학]3-1-0_교과서.pdf", "3-1", "3-1 탐구열기 교과서"),
    ("1BzKeV5ggDIupRiY9_INkVOhJT52P_i3k", "[과학]3-1-1_교과서.pdf", "3-1", "3-1 1단원 교과서"),
    ("1NLvaoDPQk_2laDq9HTAvdp4TqgErJrOc", "[과학]3-1-1_실험관찰.pdf", "3-1", "3-1 1단원 실험관찰"),
    ("1HOigZnbsICblCmsGX3nuCz6P22xRhfSZ", "[과학]3-1-2_교과서.pdf", "3-1", "3-1 2단원 교과서"),
    ("1AWABGQlul1bqj9LHl-RjTg3FUT7xD-_J", "[과학]3-1-2_실험관찰.pdf", "3-1", "3-1 2단원 실험관찰"),
    ("1Kzat6-kUC9SahOWoYkwKk-i1BpBFROFA", "[과학]3-1-3_교과서.pdf", "3-1", "3-1 3단원 교과서"),
    ("1H2L-I1EYUcpW45w4Rn-orja9kEcDxU3z", "[과학]3-1-3_실험관찰.pdf", "3-1", "3-1 3단원 실험관찰"),
    ("1TjHTdotBpFYINcbMUp3ZlE8qM1-dTkO0", "[과학]3-1-4_교과서.pdf", "3-1", "3-1 4단원 교과서"),
    ("1uQH_xBfGeB9xKjMxayls8boO5WFH_4xv", "[과학]3-1-4_실험관찰.pdf", "3-1", "3-1 4단원 실험관찰"),
]

MUS_SHORTCUTS = [
    ("1Rnxfs8jvTf1HXcs3PEZThHFzuwzfoFgI", "[음악]3_1_교과서.pdf", "3학년 전체", "1단원 교과서"),
    ("1ijm2INWuA_ichApdDk-LTeb5RTttf0Mh", "[음악]3_2_교과서.pdf", "3학년 전체", "2단원 교과서"),
    ("1yTzggUk8SgGhBDV4EaaJ5xEP37F1tcgL", "[음악]3_3_교과서.pdf", "3학년 전체", "3단원 교과서"),
    ("1-jgEy067Br4_9cdVg6c-BkBhsBjfVpMP", "[음악]3_4_교과서.pdf", "3학년 전체", "4단원 교과서"),
]

KOR_PDF_SHORTCUTS = [
    ("1RQfHtMw1LWpn8DDOEJkK6Hmxa2eQYdR4", "국어3-1가_나_교과서", "3-1", "교과서 1~6단원·독서·매체·붙임 PDF (10종)"),
    ("1x9cNFLNJDPaRztcM67qhzKzeKfKnjSJ1", "국어3-2가_나_교과서", "3-2", "교과서 1~6단원·독서·매체·붙임 PDF (10종)"),
]

FORBIDDEN_RE = re.compile(r"지도서|교사용|선생님|정답과풀이|연간지도계획")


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
        if any(k in err for k in ("violates the current security policy", "insufficientPermissions", "needs authentication")):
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
                return it["id"]
        raise RuntimeError(f"하위 폴더 생성 실패: {name} ({raw})")
    print(f"[MKDIR] {name} -> {fid}", flush=True)
    return fid


def trash_verified_children(folder_label: str, folder_id: str, targets: list[tuple[str, str]]) -> int:
    children = list_folder(folder_id)
    child_ids = {it["id"]: norm(it.get("name")) for it in children}
    removed = 0
    for tid, expected_name in targets:
        if tid not in child_ids:
            print(f"[SKIP TRASH] {folder_label}/{expected_name} (이미 없음)", flush=True)
            continue
        actual = child_ids[tid]
        run_gdrive(["mutate", "trash", tid], expect_json=False)
        print(f"[TRASH] {folder_label}/{actual} ({tid})", flush=True)
        removed += 1
    return removed


def ensure_shortcut(folder_label: str, parent_id: str, target_id: str, desired_name: str, rename_to: str | None = None):
    existing = list_folder(parent_id)
    for it in existing:
        sc_target = (it.get("shortcutDetails") or {}).get("targetId")
        if sc_target == target_id or norm(it.get("name")) == norm(rename_to or desired_name):
            print(f"[EXIST SC] {folder_label}/{norm(it.get('name'))}", flush=True)
            return it["id"]
    raw = run_gdrive(["mutate", "create-shortcut", target_id, parent_id], expect_json=False)
    sc_id = extract_id(raw)
    if not sc_id:
        for it in list_folder(parent_id):
            if (it.get("shortcutDetails") or {}).get("targetId") == target_id:
                sc_id = it["id"]
                break
    if rename_to and sc_id:
        run_gdrive(["mutate", "rename", sc_id, rename_to], expect_json=False)
        print(f"[SHORTCUT+RENAME] {folder_label}/{rename_to} -> {sc_id}", flush=True)
    else:
        print(f"[SHORTCUT] {folder_label}/{desired_name} -> {sc_id or raw}", flush=True)
    return sc_id


def drive_url(fid: str, kind: str) -> str:
    if kind == "folder":
        return f"https://drive.google.com/drive/folders/{fid}"
    return f"https://drive.google.com/file/d/{fid}/view"


def main():
    total_removed = 0
    for label, targets in TRASH_BY_FOLDER.items():
        total_removed += trash_verified_children(label, FOLDERS[label], targets)

    # 1) 01_국어: 학생 PDF 폴더 바로가기 2건 + 이름 정리
    for tid, rename_to, _sem, _note in KOR_PDF_SHORTCUTS:
        ensure_shortcut("01_국어", FOLDERS["01_국어"], tid, "pdf", rename_to=rename_to)

    # 2) 02_수학: 3-1_단원별 폴더 생성 후 학생용 단원별 PDF 12건 연결
    math_3_1_folder_id = ensure_subfolder("3-1_단원별", FOLDERS["02_수학"])
    for tid, nm in MATH_3_1_UNIT_SHORTCUTS:
        ensure_shortcut("02_수학/3-1_단원별", math_3_1_folder_id, tid, nm)

    # 3) 03_사회: 학생용 교과서·활동자료·지역화 교과서 4건 연결
    for tid, nm, _sem, _note in SOC_SHORTCUTS:
        ensure_shortcut("03_사회", FOLDERS["03_사회"], tid, nm)

    # 4) 04_과학: 학생용 교과서 5종 + 실험관찰 4종 연결
    for tid, nm, _sem, _note in SCI_SHORTCUTS:
        ensure_shortcut("04_과학", FOLDERS["04_과학"], tid, nm)

    # 5) 06_음악: 학생용 교과서 4종 연결
    for tid, nm, _sem, _note in MUS_SHORTCUTS:
        ensure_shortcut("06_음악", FOLDERS["06_음악"], tid, nm)

    # 6) 최종 드라이브 상태 재조회 및 금지 키워드 0건 검증
    all_check_folders = {**FOLDERS, "02_수학/3-1_단원별": math_3_1_folder_id}
    final_snapshot = {}
    violations = []
    for label, fid in all_check_folders.items():
        items = list_folder(fid)
        names = [norm(it.get("name")) for it in items]
        final_snapshot[label] = items
        for nm in names:
            if FORBIDDEN_RE.search(nm):
                violations.append((label, nm))
        print(f"[FINAL] {label}: {len(items)}개 -> {names}", flush=True)

    if violations:
        print(f"[ERROR] 금지 키워드 항목 잔류: {violations}", file=sys.stderr)
        sys.exit(1)

    # 7) 02_수학/3-2 복사본의 본교과서 실제 ID 매핑
    math_32_by_name = {norm(it.get("name")): it["id"] for it in final_snapshot["02_수학/3-2"]}

    # 8) data/sources.json 학생용 전용 갱신
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    sources["updatedAt"] = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")

    math_32_main = [
        ("(3-2-1)수학.pdf", "3-2 1단원 곱셈 교과서"),
        ("(3-2-2)수학.pdf", "3-2 2단원 나눗셈 교과서"),
        ("(3-2-3)수학.pdf", "3-2 3단원 원 교과서"),
        ("(3-2-4)수학.pdf", "3-2 4단원 분수 교과서"),
        ("(3-2-5)수학.pdf", "3-2 5단원 들이와 무게 교과서"),
        ("(3-2-6)수학.pdf", "3-2 6단원 그림그래프 교과서"),
    ]

    sources["textbookCollections"] = [
        {
            "subject": "국어",
            "status": "complete",
            "coverage": "3-1 · 3-2 완비 (학생용 교과서·국어활동 PDF 전용)",
            "driveFolderId": FOLDERS["01_국어"],
            "driveFolderUrl": drive_url(FOLDERS["01_국어"], "folder"),
            "items": [
                {
                    "name": "국어3-1가_나_교과서",
                    "kind": "folder",
                    "semester": "3-1",
                    "targetId": "1RQfHtMw1LWpn8DDOEJkK6Hmxa2eQYdR4",
                    "url": drive_url("1RQfHtMw1LWpn8DDOEJkK6Hmxa2eQYdR4", "folder"),
                    "note": "교과서 1~6단원·독서·매체·붙임 PDF (10종)",
                },
                {
                    "name": "국어활동3-1",
                    "kind": "folder",
                    "semester": "3-1",
                    "targetId": "1lfyieZWXZ17pPWJiqCVXVFt_35rF0xx-",
                    "url": drive_url("1lfyieZWXZ17pPWJiqCVXVFt_35rF0xx-", "folder"),
                    "note": "국어활동 1~6단원·글씨쓰기 PDF (7종)",
                },
                {
                    "name": "국어3-2가_나_교과서",
                    "kind": "folder",
                    "semester": "3-2",
                    "targetId": "1x9cNFLNJDPaRztcM67qhzKzeKfKnjSJ1",
                    "url": drive_url("1x9cNFLNJDPaRztcM67qhzKzeKfKnjSJ1", "folder"),
                    "note": "교과서 1~6단원·독서·매체·붙임 PDF (10종)",
                },
                {
                    "name": "국어활동3-2",
                    "kind": "folder",
                    "semester": "3-2",
                    "targetId": "1o-4GZH0A756m9SGBQyrcmqvuxkAX03h7",
                    "url": drive_url("1o-4GZH0A756m9SGBQyrcmqvuxkAX03h7", "folder"),
                    "note": "국어활동 1~6단원·글씨쓰기·붙임 PDF (8종)",
                },
            ],
        },
        {
            "subject": "수학",
            "status": "complete",
            "coverage": "3-1 · 3-2 완비 (학생용 교과서·수학익힘·준비물·단원핵심개념 전용)",
            "driveFolderId": FOLDERS["02_수학"],
            "driveFolderUrl": drive_url(FOLDERS["02_수학"], "folder"),
            "items": [
                {
                    "name": "(동아출판) 22개정_초등_수학 3-1 PDF.pdf",
                    "kind": "file",
                    "semester": "3-1",
                    "targetId": "1vNKbcpsXww2FFXYx3Ne9RzriGKOyjCq6",
                    "url": drive_url("1vNKbcpsXww2FFXYx3Ne9RzriGKOyjCq6", "file"),
                    "note": "3-1 교과서 전체 합본",
                },
                {
                    "name": "(동아출판) 22개정_초등_수학익힘 3-1 PDF.pdf",
                    "kind": "file",
                    "semester": "3-1",
                    "targetId": "1fD_WptyeiQhfxPrVtAFpC1p0FVLoUtIe",
                    "url": drive_url("1fD_WptyeiQhfxPrVtAFpC1p0FVLoUtIe", "file"),
                    "note": "3-1 수학익힘 전체 합본",
                },
                {
                    "name": "3-1_단원별",
                    "kind": "folder",
                    "semester": "3-1",
                    "targetId": math_3_1_folder_id,
                    "url": drive_url(math_3_1_folder_id, "folder"),
                    "note": "1~6단원 학생용 교과서·수학익힘 PDF (12종)",
                },
                {
                    "name": "3-2",
                    "kind": "folder",
                    "semester": "3-2",
                    "targetId": FOLDERS["02_수학/3-2"],
                    "url": drive_url(FOLDERS["02_수학/3-2"], "folder"),
                    "note": "1~6단원 교과서·수학익힘 + 준비물·단원핵심개념 (14종)",
                },
                *[
                    {
                        "name": nm,
                        "kind": "file",
                        "semester": "3-2",
                        "targetId": math_32_by_name[norm(nm)],
                        "url": drive_url(math_32_by_name[norm(nm)], "file"),
                        "note": note,
                    }
                    for nm, note in math_32_main
                    if norm(nm) in math_32_by_name
                ],
            ],
        },
        {
            "subject": "사회",
            "status": "partial",
            "coverage": "3-1 완비 (학생용 교과서·활동자료·지역화 교과서) / 3-2 미보유",
            "driveFolderId": FOLDERS["03_사회"],
            "driveFolderUrl": drive_url(FOLDERS["03_사회"], "folder"),
            "items": [
                {
                    "name": nm,
                    "kind": "file",
                    "semester": sem,
                    "targetId": tid,
                    "url": drive_url(tid, "file"),
                    "note": note,
                }
                for tid, nm, sem, note in SOC_SHORTCUTS
            ],
        },
        {
            "subject": "과학",
            "status": "partial",
            "coverage": "3-1 완비 (학생용 교과서 5종 · 실험관찰 4종) / 3-2 미보유",
            "driveFolderId": FOLDERS["04_과학"],
            "driveFolderUrl": drive_url(FOLDERS["04_과학"], "folder"),
            "items": [
                {
                    "name": nm,
                    "kind": "file",
                    "semester": sem,
                    "targetId": tid,
                    "url": drive_url(tid, "file"),
                    "note": note,
                }
                for tid, nm, sem, note in SCI_SHORTCUTS
            ],
        },
        {
            "subject": "도덕",
            "status": "complete",
            "coverage": "3학년 1~8단원 학생용 교과서 완비 (32종 + 1단원 합본)",
            "driveFolderId": FOLDERS["05_도덕"],
            "driveFolderUrl": drive_url(FOLDERS["05_도덕"], "folder"),
            "items": [
                {
                    "name": "도덕",
                    "kind": "folder",
                    "semester": "3학년 전체",
                    "targetId": "1b8J1V-OGgUFOb4stDnF0jfsgZAL26hNm",
                    "url": drive_url("1b8J1V-OGgUFOb4stDnF0jfsgZAL26hNm", "folder"),
                    "note": "1~8단원 차시별 학생 교과서 PDF (32종)",
                },
                {
                    "name": "도덕3_1_교과서.pdf",
                    "kind": "file",
                    "semester": "3-1",
                    "targetId": "1uAjq--5V5TGuyDNoA6-vBNMyiXhQGe5M",
                    "url": drive_url("1uAjq--5V5TGuyDNoA6-vBNMyiXhQGe5M", "file"),
                    "note": "1단원 합본 PDF",
                },
            ],
        },
        {
            "subject": "음악",
            "status": "complete",
            "coverage": "3학년 1~4단원 학생용 교과서 완비 (4종)",
            "driveFolderId": FOLDERS["06_음악"],
            "driveFolderUrl": drive_url(FOLDERS["06_음악"], "folder"),
            "items": [
                {
                    "name": nm,
                    "kind": "file",
                    "semester": sem,
                    "targetId": tid,
                    "url": drive_url(tid, "file"),
                    "note": note,
                }
                for tid, nm, sem, note in MUS_SHORTCUTS
            ],
        },
    ]

    sources["missingTextbooks"] = [
        {"subject": "과학", "scope": "3-2", "note": "3-1(교과서·실험관찰)만 보유, 3-2 미보유"},
        {"subject": "사회", "scope": "3-2", "note": "3-1 교과서·활동자료·지역화 교과서만 보유, 3-2 미보유"},
        {"subject": "미술", "scope": "3학년 전체", "note": "교과서 PDF 미보유 (수업자료만 존재)"},
        {"subject": "체육", "scope": "3학년 전체", "note": "교과서 PDF 미보유 (수업자료만 존재)"},
        {"subject": "영어", "scope": "3학년 전체", "note": "교과서 PDF 미보유"},
    ]

    tmp_path = SOURCES_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(SOURCES_PATH)

    print(f"\n[DONE] 총 {total_removed}건 제거, 학생용 전용 정제 및 data/sources.json 갱신 완료", flush=True)


if __name__ == "__main__":
    main()
