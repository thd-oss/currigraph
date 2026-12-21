#!/usr/bin/env python3
"""
CurriGraph 3학년 통합 DB — Google Drive 폴더 & Google Sheets 동기화 스크립트

사용법:
  python3 scripts/sync_drive_sheets.py --dry-run   # 로컬 8시트 매트릭스 생성 및 검증만 수행
  python3 scripts/sync_drive_sheets.py             # Drive 폴더·스프레드시트 생성/갱신 + sources.json/Code.gs 동기화

주의:
- 공개 저장소 파일(data/sources.json, apps-script/Code.gs)에는 개인 이메일·비밀 토큰을 절대 기록하지 않습니다.
- gdrive/gsheets 호출 간 0.9초 대기 및 403/429 지수 백오프([8, 15, 25, 40, 60])를 적용합니다.
- gsheets mutate batch 페이로드는 반드시 "data" 키를 사용합니다("values" 금지).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import unicodedata
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any

HUB_ROOT_FOLDER_ID = "14IMOTXcqFnAUh2CyRn1xrTG2LVgD_rdk"
SPREADSHEET_TITLE = "CurriGraph_3학년_통합DB"
REQUEST_INTERVAL_SEC = 0.9
BACKOFF_SCHEDULE_SEC = [8, 15, 25, 40, 60]

SHEET_SPECS: list[tuple[str, str, list[str], list[int]]] = [
    (
        "01_단원_연간계획",
        "#1E3A5F",
        ["단원ID", "교과", "학기", "단원번호", "단원명", "기본시작주", "기본종료주", "계획시작주", "계획종료주", "시수", "소속프로젝트ID", "배치상태", "성취기준JSON", "단원요약", "키워드JSON", "지도개념JSON", "요구개념JSON"],
        [120, 68, 56, 72, 230, 82, 82, 82, 82, 60, 128, 92, 180, 300, 200, 200, 200],
    ),
    (
        "02_차시_세부목록",
        "#0F766E",
        ["차시ID", "단원ID", "교과", "학기", "단원명", "차시번호", "학습주제", "원시수", "쪽수", "달성상태", "소속프로젝트ID", "통합슬롯ID"],
        [150, 120, 68, 56, 210, 72, 320, 64, 90, 84, 128, 150],
    ),
    (
        "03_프로젝트_재구성",
        "#1D4ED8",
        ["프로젝트ID", "학기", "시작주", "종료주", "프로젝트명", "핵심질문", "포함단원JSON", "원시수", "편성시수", "절감시수", "전개메모", "색상", "전용폴더ID", "전용폴더URL", "출처추천ID", "차시통합편성JSON", "보류차시JSON"],
        [130, 56, 68, 68, 220, 300, 210, 68, 72, 72, 320, 84, 180, 220, 110, 360, 130],
    ),
    (
        "04_추천_시나리오뱅크",
        "#7C3AED",
        ["추천ID", "학기", "유형", "추천프로젝트명", "핵심질문", "묶음단원JSON", "권장시작주", "권장종료주", "예상절감시수", "추천근거", "핵심성취기준JSON", "해소위계JSON", "색상", "채택여부"],
        [100, 56, 86, 220, 300, 220, 82, 82, 92, 340, 220, 180, 84, 80],
    ),
    (
        "05_위계_및_연계",
        "#B45309",
        ["엣지ID", "유형", "선행단원ID", "후행단원ID", "핵심개념JSON", "강도", "근거설명", "출처", "검토상태", "해결모드", "브릿지메모"],
        [120, 92, 120, 120, 200, 86, 360, 130, 90, 96, 220],
    ),
    (
        "06_성취기준_달성현황",
        "#047857",
        ["성취기준ID", "교과", "영역", "구분", "달성상태", "연결단원수", "연결단원JSON", "성취기준내용", "핵심아이디어", "지식이해", "과정기능", "가치태도", "원문URL"],
        [110, 68, 130, 84, 84, 82, 180, 340, 240, 240, 240, 240, 240],
    ),
    (
        "07_핵심개념_사전",
        "#4338CA",
        ["개념ID", "개념명", "영역", "설명"],
        [200, 200, 130, 360],
    ),
    (
        "08_교과서_원문링크",
        "#334155",
        ["구분", "교과", "학기", "제목_파일명", "상세정보", "드라이브ID", "드라이브URL", "용량Bytes"],
        [110, 90, 84, 280, 260, 230, 280, 100],
    ),
    (
        "09_해체_내용원자",
        "#0F766E",
        ["원자ID", "교과", "영역", "권장학기", "교수내용명", "핵심지식범위", "핵심기능범위", "교과서쪽수범위", "순수시수", "원단원ID", "원단원명", "원차시JSON", "성취기준JSON", "선수원자JSON", "주제태그JSON", "배당주제ID"],
        [124, 68, 120, 72, 230, 300, 280, 150, 72, 120, 190, 200, 180, 180, 180, 110],
    ),
    (
        "10_고급_주제모듈",
        "#0369A1",
        ["주제ID", "학기", "시작주", "종료주", "대주제명", "핵심질문", "배당원자JSON", "추가활동JSON", "총편성시수", "색상", "전용폴더ID", "전용폴더URL", "설계메모"],
        [110, 56, 68, 68, 240, 320, 320, 300, 84, 84, 180, 220, 280],
    ),
]


def hex_to_rgb(hex_color: str) -> dict[str, float]:
    h = hex_color.lstrip("#")
    return {
        "red": int(h[0:2], 16) / 255.0,
        "green": int(h[2:4], 16) / 255.0,
        "blue": int(h[4:6], 16) / 255.0,
    }


def resolve_repo_root() -> Path:
    return Path(__file__).resolve().parent.parent


def load_json(path: Path) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, data: Any) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def format_pages(pages: Any) -> str:
    if not pages:
        return ""
    if isinstance(pages, list):
        if len(pages) == 2 and pages[0] != pages[1]:
            return f"{pages[0]}~{pages[1]}"
        return str(pages[0])
    return str(pages)


def build_sheet_rows(root: Path) -> dict[str, list[list[Any]]]:
    data_dir = root / "data"
    units = load_json(data_dir / "units.json")
    themes = load_json(data_dir / "themes.json")
    recommendations = load_json(data_dir / "recommendations.json")
    edges = load_json(data_dir / "edges.json")
    standards = load_json(data_dir / "standards.json")
    concepts = load_json(data_dir / "concepts.json")
    sources = load_json(data_dir / "sources.json")

    unit_map = {u["id"]: u for u in units}

    # Map units & lessons to theme / integrated slot
    unit_theme_map: dict[str, str] = {}
    lesson_slot_map: dict[str, tuple[str, str]] = {}
    adopted_rec_ids: set[str] = set()
    for t in themes:
        if t.get("sourceRecommendationId"):
            adopted_rec_ids.add(t["sourceRecommendationId"])
        for uid in t.get("unitIds", []):
            unit_theme_map[uid] = t["id"]
        for slot in t.get("integratedSchedule", []):
            for lid in slot.get("sourceLessonIds", []):
                lesson_slot_map[lid] = (t["id"], slot["slotId"])

    # 01_단원_연간계획
    rows_01: list[list[Any]] = []
    for u in units:
        uid = u["id"]
        tid = unit_theme_map.get(uid, "")
        if tid:
            status = "프로젝트통합"
        elif u.get("plannedWeekStart") != u.get("defaultWeekStart"):
            status = "이동됨"
        else:
            status = "기본배치"
        rows_01.append([
            uid,
            u.get("subject", ""),
            u.get("semester", 1),
            str(u.get("unitNumber", "")),
            u.get("title", ""),
            u.get("defaultWeekStart", 1),
            u.get("defaultWeekEnd", 1),
            u.get("plannedWeekStart", u.get("defaultWeekStart", 1)),
            u.get("plannedWeekEnd", u.get("defaultWeekEnd", 1)),
            u.get("totalHours", 0),
            tid,
            status,
            json.dumps(u.get("standardIds", []), ensure_ascii=False),
            u.get("unitSummary", ""),
            json.dumps(u.get("themeKeywords", []), ensure_ascii=False),
            json.dumps(u.get("teachesConcepts", []), ensure_ascii=False),
            json.dumps(u.get("requiresConcepts", []), ensure_ascii=False),
        ])

    # 02_차시_세부목록
    rows_02: list[list[Any]] = []
    for u in units:
        uid = u["id"]
        for idx, l in enumerate(u.get("lessons", [])):
            lid = f"{uid}_L{idx + 1:02d}"
            tid, slot_id = lesson_slot_map.get(lid, (unit_theme_map.get(uid, ""), ""))
            status = "편성됨" if slot_id else "기본배치"
            rows_02.append([
                lid,
                uid,
                u.get("subject", ""),
                u.get("semester", 1),
                u.get("title", ""),
                l.get("lessonNo", idx + 1),
                l.get("title", ""),
                l.get("hours", 0),
                format_pages(l.get("pages")),
                status,
                tid,
                slot_id,
            ])

    # 03_프로젝트_재구성
    rows_03: list[list[Any]] = []
    for t in themes:
        orig_hours = sum(unit_map[uid]["totalHours"] for uid in t.get("unitIds", []) if uid in unit_map)
        sched = t.get("integratedSchedule", [])
        planned_hours = sum(int(s.get("hours", 0)) for s in sched) if sched else orig_hours - int(t.get("savedHours", 0))
        sem = t.get("semester") or (1 if t.get("plannedWeekStart", 1) <= 17 else 2)
        rows_03.append([
            t["id"],
            sem,
            t.get("plannedWeekStart", 1),
            t.get("plannedWeekEnd", 1),
            t.get("title", ""),
            t.get("drivingQuestion", ""),
            json.dumps(t.get("unitIds", []), ensure_ascii=False),
            orig_hours,
            planned_hours,
            t.get("savedHours", 0),
            t.get("sequenceMemo", ""),
            t.get("color", "#2563EB"),
            t.get("driveFolderId") or "",
            t.get("driveFolderUrl") or "",
            t.get("sourceRecommendationId") or "",
            json.dumps(sched, ensure_ascii=False),
            json.dumps(t.get("omittedLessonIds", []), ensure_ascii=False),
        ])

    # 04_추천_시나리오뱅크
    rows_04: list[list[Any]] = []
    for r in recommendations:
        rows_04.append([
            r["id"],
            r.get("semester", 1),
            r.get("category", "주제융합"),
            r.get("title", ""),
            r.get("drivingQuestion", ""),
            json.dumps(r.get("unitIds", []), ensure_ascii=False),
            r.get("recommendedWeekStart", 1),
            r.get("recommendedWeekEnd", 1),
            r.get("expectedSavedHours", 0),
            r.get("rationale", ""),
            json.dumps(r.get("keyStandardIds", []), ensure_ascii=False),
            json.dumps(r.get("resolvesEdgeIds", []), ensure_ascii=False),
            r.get("color", "#2563EB"),
            "채택됨" if r["id"] in adopted_rec_ids else "후보",
        ])

    # 05_위계_및_연계
    rows_05: list[list[Any]] = []
    for e in edges:
        res = e.get("resolution") or {}
        rows_05.append([
            e["id"],
            e.get("type", "REQUIRES"),
            e.get("sourceUnitId", ""),
            e.get("targetUnitId", ""),
            json.dumps(e.get("conceptIds", []), ensure_ascii=False),
            e.get("strength", "must"),
            e.get("rationale", ""),
            e.get("origin", ""),
            e.get("reviewStatus", "approved"),
            res.get("mode") or "",
            res.get("bridgeMemo") or "",
        ])

    # 06_성취기준_달성현황
    std_to_units: dict[str, list[str]] = {}
    for u in units:
        for sid in u.get("standardIds", []):
            std_to_units.setdefault(sid, []).append(u["id"])

    rows_06: list[list[Any]] = []
    for s in standards:
        sid = s["id"]
        linked = sorted(set(std_to_units.get(sid, [])))
        elems = s.get("elements") or {}
        def fmt_elem(v: Any) -> str:
            if isinstance(v, list):
                return " / ".join(str(x) for x in v)
            return str(v or "")
        scope = "3학년핵심" if linked else "3~4학년군(4학년예정)"
        status = "편성완료" if linked else "미연결"
        rows_06.append([
            sid,
            s.get("subject", ""),
            s.get("domain", ""),
            scope,
            status,
            len(linked),
            json.dumps(linked, ensure_ascii=False),
            s.get("text", ""),
            s.get("coreIdea", ""),
            fmt_elem(elems.get("knowledge")),
            fmt_elem(elems.get("process")),
            fmt_elem(elems.get("values")),
            s.get("driveUrl", ""),
        ])

    # 07_핵심개념_사전
    rows_07: list[list[Any]] = []
    for c in concepts:
        rows_07.append([
            c["id"],
            c.get("canonicalName", ""),
            c.get("category", ""),
            c.get("description", ""),
        ])

    # 08_교과서_원문링크
    rows_08: list[list[Any]] = []
    for d in sources.get("curriculumDocs", []):
        rows_08.append([
            "교육과정원문",
            d.get("subject", ""),
            "공통",
            d.get("title", ""),
            f"{d.get('bookNo', '')} · {d.get('noticeNo', '')}",
            d.get("driveFileId", ""),
            d.get("driveUrl", ""),
            d.get("sizeBytes", 0),
        ])
    for col in sources.get("textbookCollections", []):
        subj = col.get("subject", "")
        for item in col.get("items", []):
            rows_08.append([
                f"교과서({item.get('kind', 'file')})",
                subj,
                item.get("semester", ""),
                item.get("name", ""),
                item.get("note", ""),
                item.get("targetId", ""),
                item.get("url", ""),
                0,
            ])

    rows_09: list[list[Any]] = []
    rows_10: list[list[Any]] = []
    atoms_path = resolve_repo_root() / "data" / "content_atoms.json"
    adv_mods_path = resolve_repo_root() / "data" / "advanced_modules.json"
    content_atoms = load_json(atoms_path) if atoms_path.exists() else []
    adv_modules = load_json(adv_mods_path) if adv_mods_path.exists() else []
    assigned_mod_by_atom: dict[str, str] = {}
    atom_hours_map: dict[str, int] = {}
    for a in content_atoms:
        atom_hours_map[a["id"]] = int(a.get("coreHours", 1))
    for m in adv_modules:
        for aid in m.get("atomIds", []):
            assigned_mod_by_atom.setdefault(aid, m["id"])
    for a in content_atoms:
        rows_09.append([
            a.get("id", ""),
            a.get("subject", ""),
            a.get("domain", ""),
            a.get("recommendedSemester", 1),
            a.get("title", ""),
            a.get("knowledgeScope", ""),
            a.get("skillScope", ""),
            a.get("textbookScope", ""),
            int(a.get("coreHours", 1)),
            a.get("sourceUnitId", ""),
            a.get("sourceUnitTitle", ""),
            json.dumps(a.get("sourceLessonIds", []), ensure_ascii=False),
            json.dumps(a.get("standardIds", []), ensure_ascii=False),
            json.dumps(a.get("prerequisiteAtomIds", []), ensure_ascii=False),
            json.dumps(a.get("themeTags", []), ensure_ascii=False),
            assigned_mod_by_atom.get(a.get("id", ""), ""),
        ])
    for m in adv_modules:
        core_h = sum(atom_hours_map.get(aid, 0) for aid in m.get("atomIds", []))
        act_h = sum(int(act.get("hours", 0)) for act in m.get("customActivities", []))
        rows_10.append([
            m.get("id", ""),
            m.get("semester", 1),
            m.get("plannedWeekStart", 1),
            m.get("plannedWeekEnd", 1),
            m.get("title", ""),
            m.get("drivingQuestion", ""),
            json.dumps(m.get("atomIds", []), ensure_ascii=False),
            json.dumps(m.get("customActivities", []), ensure_ascii=False),
            core_h + act_h,
            m.get("color", "#0D9488"),
            m.get("driveFolderId") or "",
            m.get("driveFolderUrl") or "",
            m.get("memo", ""),
        ])

    return {
        "01_단원_연간계획": rows_01,
        "02_차시_세부목록": rows_02,
        "03_프로젝트_재구성": rows_03,
        "04_추천_시나리오뱅크": rows_04,
        "05_위계_및_연계": rows_05,
        "06_성취기준_달성현황": rows_06,
        "07_핵심개념_사전": rows_07,
        "08_교과서_원문링크": rows_08,
        "09_해체_내용원자": rows_09,
        "10_고급_주제모듈": rows_10,
    }


def run_cli(args: list[str], account: str | None = None, expect_json: bool = True) -> Any:
    env = os.environ.copy()
    if account:
        env["AGY_ACCOUNT"] = account
    last_err = ""
    for attempt in range(len(BACKOFF_SCHEDULE_SEC) + 1):
        time.sleep(REQUEST_INTERVAL_SEC)
        proc = subprocess.run(args, capture_output=True, text=True, env=env)
        if proc.returncode == 0:
            out = proc.stdout.strip()
            if not expect_json:
                return out
            if not out:
                return {}
            return json.loads(out)
        err_text = (proc.stderr or "") + "\n" + (proc.stdout or "")
        last_err = err_text.strip()
        is_rate_limit = any(k in err_text for k in ["403", "429", "RATE_LIMIT", "rateLimitExceeded", "Quota exceeded", "RESOURCE_EXHAUSTED"])
        if is_rate_limit and attempt < len(BACKOFF_SCHEDULE_SEC):
            wait_sec = BACKOFF_SCHEDULE_SEC[attempt]
            print(f"[backoff] {wait_sec}s 대기 후 재시도 ({attempt + 1}/{len(BACKOFF_SCHEDULE_SEC)}): {' '.join(args[:4])}", file=sys.stderr)
            time.sleep(wait_sec)
            continue
        raise RuntimeError(f"CLI 실패 ({' '.join(args)}): {last_err}")
    raise RuntimeError(f"CLI 재시도 초과 ({' '.join(args)}): {last_err}")


def list_folder_items(folder_id: str, account: str | None) -> list[dict[str, Any]]:
    res = run_cli(["gdrive", "readonly", "ls", "--json", folder_id], account=account)
    if isinstance(res, list):
        return res
    return res.get("files", res.get("items", []))


def find_item_by_name(items: list[dict[str, Any]], name: str, mime_type: str | None = None) -> dict[str, Any] | None:
    target = unicodedata.normalize("NFC", name)
    for item in items:
        item_name = unicodedata.normalize("NFC", str(item.get("name", "")))
        if item_name == target:
            if mime_type is None or item.get("mimeType") == mime_type:
                return item
    return None


def ensure_folder(parent_id: str, name: str, account: str | None) -> dict[str, str]:
    items = list_folder_items(parent_id, account)
    existing = find_item_by_name(items, name, "application/vnd.google-apps.folder")
    if existing:
        fid = existing["id"]
        print(f"[reuse] 폴더 '{name}' -> {fid}")
        return {"id": fid, "name": name, "url": f"https://drive.google.com/drive/folders/{fid}"}
    raw_out = run_cli(["gdrive", "mutate", "mkdir", name, "--parent", parent_id, "--json"], account=account, expect_json=False)
    fid = None
    if raw_out:
        try:
            parsed = json.loads(raw_out)
            if isinstance(parsed, dict):
                fid = parsed.get("id")
        except json.JSONDecodeError:
            m = re.search(r"([a-zA-Z0-9_-]{20,})", raw_out)
            if m:
                fid = m.group(1)
    if not fid:
        items_after = list_folder_items(parent_id, account)
        found = find_item_by_name(items_after, name, "application/vnd.google-apps.folder")
        if not found:
            raise RuntimeError(f"생성된 폴더 '{name}' ID 확인 실패: {raw_out}")
        fid = found["id"]
    print(f"[create] 폴더 '{name}' -> {fid}")
    return {"id": fid, "name": name, "url": f"https://drive.google.com/drive/folders/{fid}"}


def ensure_spreadsheet(parent_id: str, title: str, account: str | None) -> dict[str, str]:
    items = list_folder_items(parent_id, account)
    existing = find_item_by_name(items, title, "application/vnd.google-apps.spreadsheet")
    if existing:
        sid = existing["id"]
        print(f"[reuse] 스프레드시트 '{title}' -> {sid}")
        return {"id": sid, "name": title, "url": f"https://docs.google.com/spreadsheets/d/{sid}/edit"}
    raw_out = run_cli(["gsheets", "mutate", "create", "--title", title, "--json"], account=account, expect_json=False)
    sid = None
    if raw_out:
        try:
            parsed = json.loads(raw_out)
            if isinstance(parsed, dict):
                sid = parsed.get("spreadsheetId") or parsed.get("id")
        except json.JSONDecodeError:
            m = re.search(r"([a-zA-Z0-9_-]{25,})", raw_out)
            if m:
                sid = m.group(1)
    if not sid:
        raise RuntimeError(f"스프레드시트 ID 파싱 실패: {raw_out}")
    run_cli(["gdrive", "mutate", "mv", sid, parent_id], account=account, expect_json=False)
    print(f"[create+mv] 스프레드시트 '{title}' -> {sid} (parent={parent_id})")
    return {"id": sid, "name": title, "url": f"https://docs.google.com/spreadsheets/d/{sid}/edit"}


def configure_sheets_structure(spreadsheet_id: str, account: str | None) -> None:
    meta = run_cli(["gsheets", "readonly", "info", spreadsheet_id, "--json"], account=account)
    existing_sheets = meta.get("sheets", [])
    existing_by_title = {
        s["properties"]["title"]: s["properties"].get("sheetId", 0)
        for s in existing_sheets
    }

    requests: list[dict[str, Any]] = []
    # Assign deterministic sheetIds 101..108 for newly created tabs
    target_ids: dict[str, int] = {}
    first_sheet = existing_sheets[0]["properties"] if existing_sheets else None
    first_reused = False

    for idx, (title, _, headers, _) in enumerate(SHEET_SPECS):
        if title in existing_by_title:
            target_ids[title] = existing_by_title[title]
        elif first_sheet and not first_reused and first_sheet["title"] not in {s[0] for s in SHEET_SPECS}:
            sid = first_sheet.get("sheetId", 0)
            target_ids[title] = sid
            first_reused = True
            requests.append({
                "updateSheetProperties": {
                    "properties": {
                        "sheetId": sid,
                        "title": title,
                        "index": idx,
                        "gridProperties": {"frozenRowCount": 1, "columnCount": max(len(headers), 18), "rowCount": 420},
                    },
                    "fields": "title,index,gridProperties.frozenRowCount,gridProperties.columnCount,gridProperties.rowCount",
                }
            })
        else:
            sid = 101 + idx
            while sid in existing_by_title.values() or sid in target_ids.values():
                sid += 10
            target_ids[title] = sid
            requests.append({
                "addSheet": {
                    "properties": {
                        "sheetId": sid,
                        "title": title,
                        "index": idx,
                        "gridProperties": {"frozenRowCount": 1, "columnCount": max(len(headers), 18), "rowCount": 420},
                    }
                }
            })

    # Apply ordering, header colors, frozen row, row height, column widths
    for idx, (title, color_hex, headers, widths) in enumerate(SHEET_SPECS):
        sid = target_ids[title]
        rgb = hex_to_rgb(color_hex)
        requests.append({
            "updateSheetProperties": {
                "properties": {
                    "sheetId": sid,
                    "index": idx,
                    "gridProperties": {"frozenRowCount": 1},
                    "tabColorStyle": {"rgbColor": rgb},
                },
                "fields": "index,gridProperties.frozenRowCount,tabColorStyle",
            }
        })
        requests.append({
            "repeatCell": {
                "range": {
                    "sheetId": sid,
                    "startRowIndex": 0,
                    "endRowIndex": 1,
                    "startColumnIndex": 0,
                    "endColumnIndex": len(headers),
                },
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColor": rgb,
                        "horizontalAlignment": "CENTER",
                        "verticalAlignment": "MIDDLE",
                        "wrapStrategy": "WRAP",
                        "textFormat": {
                            "bold": True,
                            "foregroundColor": {"red": 1.0, "green": 1.0, "blue": 1.0},
                        },
                    }
                },
                "fields": "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,wrapStrategy,textFormat)",
            }
        })
        requests.append({
            "updateDimensionProperties": {
                "range": {"sheetId": sid, "dimension": "ROWS", "startIndex": 0, "endIndex": 1},
                "properties": {"pixelSize": 32},
                "fields": "pixelSize",
            }
        })
        for col_idx, px in enumerate(widths):
            requests.append({
                "updateDimensionProperties": {
                    "range": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": col_idx, "endIndex": col_idx + 1},
                    "properties": {"pixelSize": px},
                    "fields": "pixelSize",
                }
            })

    with tempfile.NamedTemporaryFile("w", suffix=".json", encoding="utf-8", delete=False) as tf:
        json.dump({"requests": requests}, tf, ensure_ascii=False)
        req_path = tf.name
    try:
        run_cli(["gsheets", "mutate", "raw-batch", spreadsheet_id, "-f", req_path], account=account, expect_json=False)
        print(f"[format] 8개 시트 구조·헤더 고정·색상·열너비 적용 완료 ({len(requests)} requests)")
    finally:
        Path(req_path).unlink(missing_ok=True)


def col_letter(n: int) -> str:
    res = ""
    while n > 0:
        n, rem = divmod(n - 1, 26)
        res = chr(65 + rem) + res
    return res


def upload_sheet_data(spreadsheet_id: str, sheet_rows: dict[str, list[list[Any]]], account: str | None) -> None:
    ops: list[dict[str, Any]] = []
    for title, _, headers, _ in SHEET_SPECS:
        rows = sheet_rows[title]
        end_col = col_letter(len(headers))
        ops.append({"op": "clear", "range": f"'{title}'!A1:{end_col}500"})
        matrix = [headers] + rows
        ops.append({
            "op": "write",
            "range": f"'{title}'!A1:{end_col}{len(matrix)}",
            "data": matrix,
            "value_input": "RAW",
        })

    with tempfile.NamedTemporaryFile("w", suffix=".json", encoding="utf-8", delete=False) as tf:
        json.dump(ops, tf, ensure_ascii=False)
        ops_path = tf.name
    try:
        run_cli(["gsheets", "mutate", "batch", spreadsheet_id, "-f", ops_path, "--value-input", "RAW"], account=account, expect_json=False)
        print(f"[upload] 8개 시트 데이터 일괄 적재 완료")
    finally:
        Path(ops_path).unlink(missing_ok=True)


def update_local_metadata(root: Path, folder_meta: dict[str, dict[str, str]]) -> None:
    sources_path = root / "data" / "sources.json"
    sources = load_json(sources_path)
    df = sources.setdefault("driveFolders", {})
    for key in ["database", "spreadsheet", "outputs", "outputsSem1", "outputsSem2", "outputsTemplates"]:
        df[key] = folder_meta[key]
    kst = timezone(timedelta(hours=9))
    sources["updatedAt"] = datetime.now(kst).isoformat(timespec="seconds")
    save_json(sources_path, sources)
    print(f"[sync] data/sources.json driveFolders 업데이트 완료")

    code_gs_path = root / "apps-script" / "Code.gs"
    if code_gs_path.exists():
        text = code_gs_path.read_text(encoding="utf-8")
        replacements = {
            "DATABASE_FOLDER_ID": folder_meta["database"]["id"],
            "OUTPUTS_ROOT_FOLDER_ID": folder_meta["outputs"]["id"],
            "OUTPUTS_SEM1_FOLDER_ID": folder_meta["outputsSem1"]["id"],
            "OUTPUTS_SEM2_FOLDER_ID": folder_meta["outputsSem2"]["id"],
            "OUTPUTS_TEMPLATES_FOLDER_ID": folder_meta["outputsTemplates"]["id"],
        }
        for const_name, new_val in replacements.items():
            text = re.sub(
                rf"(const {const_name}\s*=\s*)'[^']*';",
                rf"\1'{new_val}';",
                text,
            )
        code_gs_path.write_text(text, encoding="utf-8")
        print(f"[sync] apps-script/Code.gs 폴더 ID 상수 동기화 완료")


def main() -> int:
    parser = argparse.ArgumentParser(description="CurriGraph Drive/Sheets 동기화")
    parser.add_argument("--dry-run", action="store_true", help="로컬 8시트 매트릭스 검증만 수행")
    parser.add_argument("--account", default=os.environ.get("AGY_ACCOUNT") or None, help="Google 계정 (미지정 시 AGY_ACCOUNT 환경변수 또는 기본 연결 계정 사용)")
    args = parser.parse_args()

    root = resolve_repo_root()
    sheet_rows = build_sheet_rows(root)

    print("=== 8개 시트 행 수 요약 ===")
    for title, _, headers, _ in SHEET_SPECS:
        rows = sheet_rows[title]
        for r in rows:
            assert len(r) == len(headers), f"{title} 컬럼 수 불일치: {len(r)} != {len(headers)}"
        print(f"  - {title}: {len(rows)}행 × {len(headers)}열")

    if args.dry_run:
        print("[dry-run] 로컬 검증 통과")
        return 0

    db_folder = ensure_folder(HUB_ROOT_FOLDER_ID, "03_앱_데이터베이스", args.account)
    _snapshots_folder = ensure_folder(db_folder["id"], "snapshots", args.account)
    outputs_folder = ensure_folder(HUB_ROOT_FOLDER_ID, "04_수업_산출물_및_활동지", args.account)
    sem1_folder = ensure_folder(outputs_folder["id"], "1학기_프로젝트", args.account)
    sem2_folder = ensure_folder(outputs_folder["id"], "2학기_프로젝트", args.account)
    templates_folder = ensure_folder(outputs_folder["id"], "공통_양식", args.account)

    spreadsheet = ensure_spreadsheet(db_folder["id"], SPREADSHEET_TITLE, args.account)
    configure_sheets_structure(spreadsheet["id"], args.account)
    upload_sheet_data(spreadsheet["id"], sheet_rows, args.account)

    folder_meta = {
        "database": db_folder,
        "spreadsheet": spreadsheet,
        "outputs": outputs_folder,
        "outputsSem1": sem1_folder,
        "outputsSem2": sem2_folder,
        "outputsTemplates": templates_folder,
    }
    update_local_metadata(root, folder_meta)

    print("\n=== 생성/동기화 결과 요약 ===")
    for k, v in folder_meta.items():
        print(f"  {k}: {v['id']} | {v['url']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
