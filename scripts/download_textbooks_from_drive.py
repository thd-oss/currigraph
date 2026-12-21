"""
data/sources.json의 6개 교과(국어·수학·사회·과학·도덕·음악) 학생용 교과서를
raw_docs/textbooks_3rd/<교과>/<하위>/ 경로에 멱등·재개 가능 방식으로 다운로드한다.
(중복 합본/중복 노출 파일은 건너뜀, 매직 바이트 검증 포함)

실행: python3 -u scripts/download_textbooks_from_drive.py
"""
import json
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCES_PATH = ROOT_DIR / "data" / "sources.json"
OUT_ROOT = ROOT_DIR / "raw_docs" / "textbooks_3rd"

FOLDER_MIME = "application/vnd.google-apps.folder"
SHORTCUT_MIME = "application/vnd.google-apps.shortcut"
SLIDES_MIME = "application/vnd.google-apps.presentation"

BACKOFF_DELAYS = [8, 15, 25, 40, 60, 60]
REQUEST_GAP_SEC = 0.8

SKIP_NAMES = {
    "(동아출판) 22개정_초등_수학 3-1 PDF.pdf",
    "(동아출판) 22개정_초등_수학익힘 3-1 PDF.pdf",
    "도덕3_1_교과서.pdf",
}
SKIP_FOLDER_NAMES = {"movie", "contents", "영상", "콘텐츠"}


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s or "")


def is_valid_file(path: Path) -> bool:
    if not path.exists() or path.stat().st_size == 0:
        return False
    ext = path.suffix.lower()
    with open(path, "rb") as f:
        head = f.read(8)
    if ext == ".pdf":
        return head.startswith(b"%PDF-")
    if ext in (".pptx", ".docx", ".xlsx", ".zip"):
        return head.startswith(b"PK")
    return path.stat().st_size > 100


def run_gdrive(args: list[str], expect_json: bool = False):
    cmd = ["gdrive"] + args + (["--json"] if expect_json else [])
    for attempt in range(len(BACKOFF_DELAYS) + 1):
        time.sleep(REQUEST_GAP_SEC)
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode == 0:
            out = p.stdout.strip()
            if not expect_json:
                return out
            if not out:
                return []
            data = json.loads(out)
            return data.get("files", []) if isinstance(data, dict) else (data or [])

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

        print(f"[ERROR] {' '.join(cmd)}\n{err}", file=sys.stderr)
        sys.exit(1)

    raise RuntimeError(f"최대 재시도 초과: {' '.join(cmd)}")


def list_folder(folder_id: str) -> list[dict]:
    return run_gdrive(["readonly", "ls", folder_id, "--max", "100"], expect_json=True)


def download_file(file_id: str, dest: Path, mime_hint: str = "") -> str:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if is_valid_file(dest):
        return "skip"
    if dest.exists():
        dest.unlink()

    if mime_hint == SLIDES_MIME:
        run_gdrive(["readonly", "export", file_id, str(dest), "--format", "pptx"], expect_json=False)
    else:
        run_gdrive(["readonly", "download", file_id, "--out", str(dest)], expect_json=False)

    if not is_valid_file(dest):
        print(f"[ERROR] 손상 또는 빈 파일: {dest} (size={dest.stat().st_size if dest.exists() else -1})", file=sys.stderr)
        sys.exit(1)
    return "downloaded"


def download_folder_recursive(
    folder_id: str,
    local_dir: Path,
    folder_label: str,
    seen_ids: set,
    manifest_list: list,
    stats: dict,
):
    children = sorted(list_folder(folder_id), key=lambda c: norm(c.get("name")))
    print(f"  [FOLDER] {folder_label} ({len(children)} items)", flush=True)
    for ch in children:
        ch_mime = ch.get("mimeType", "")
        if ch_mime == SHORTCUT_MIME:
            sd = ch.get("shortcutDetails") or {}
            ch_id = sd.get("targetId") or ch["id"]
            ch_mime = sd.get("targetMimeType", "")
        else:
            ch_id = ch["id"]
        if ch_id in seen_ids:
            continue
        seen_ids.add(ch_id)
        ch_name = norm(ch.get("name"))
        if ch_mime == FOLDER_MIME:
            if ch_name.lower() in SKIP_FOLDER_NAMES:
                print(f"    [OMIT FOLDER] {folder_label}/{ch_name}", flush=True)
                continue
            download_folder_recursive(
                ch_id,
                local_dir / ch_name,
                f"{folder_label}/{ch_name}",
                seen_ids,
                manifest_list,
                stats,
            )
            continue
        dest = local_dir / ch_name
        status = download_file(ch_id, dest, ch_mime)
        stats[status] += 1
        mb = dest.stat().st_size / (1024 * 1024)
        print(f"    [{status.upper()}] {ch_name} ({mb:.2f} MB)", flush=True)
        manifest_list.append({
            "folder": folder_label,
            "name": ch_name,
            "path": str(dest.relative_to(ROOT_DIR)),
            "sizeBytes": dest.stat().st_size,
            "driveId": ch_id,
        })


def main():
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    manifest = {}
    stats = {"downloaded": 0, "skip": 0}

    for col in sources.get("textbookCollections", []):
        subj = col["subject"]
        subj_dir = OUT_ROOT / subj
        manifest[subj] = []
        seen_ids = set()

        print(f"\n=== [{subj}] 다운로드 시작 ===", flush=True)
        for item in col.get("items", []):
            name = norm(item["name"])
            tid = item["targetId"]
            kind = item["kind"]

            if name in SKIP_NAMES:
                print(f"  [OMIT DUP] {name}", flush=True)
                continue
            if tid in seen_ids:
                continue
            seen_ids.add(tid)

            if kind == "folder":
                download_folder_recursive(
                    tid,
                    subj_dir / name,
                    name,
                    seen_ids,
                    manifest[subj],
                    stats,
                )
            else:
                sem = item.get("semester", "all")
                dest = subj_dir / sem / name if subj in ("사회", "과학") else subj_dir / name
                status = download_file(tid, dest)
                stats[status] += 1
                mb = dest.stat().st_size / (1024 * 1024)
                print(f"  [{status.upper()}] {name} ({mb:.2f} MB)", flush=True)
                manifest[subj].append({
                    "folder": sem if subj in ("사회", "과학") else "",
                    "name": name,
                    "path": str(dest.relative_to(ROOT_DIR)),
                    "sizeBytes": dest.stat().st_size,
                    "driveId": tid,
                })

    manifest_path = OUT_ROOT / "_manifest.json"
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"\n=== 다운로드 완료: 신규 {stats['downloaded']}건, 기존스킵 {stats['skip']}건 ===", flush=True)
    for subj, files in manifest.items():
        total_mb = sum(f["sizeBytes"] for f in files) / (1024 * 1024)
        print(f"  - {subj}: {len(files)}개 파일 ({total_mb:.1f} MB)", flush=True)


if __name__ == "__main__":
    main()
