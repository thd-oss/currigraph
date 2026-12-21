#!/usr/bin/env python3
"""
6교과 해체 원자(data/atoms_extracted/*.json) 병합 + 교과 간 핵심 선수 위계 연결 +
8대 주제 탈교과서 연간 재구성 예시안(advanced_templates.json, advanced_modules.json) 생성 및 무결성 검증.
"""

from __future__ import annotations

import json
from collections import deque
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
EXTRACTED_DIR = ROOT / "data" / "atoms_extracted"
SUBJECT_FILES = ["kor.json", "math.json", "soc.json", "sci.json", "mor.json", "mus.json"]

# 교과 간 핵심 선수 위계 (target_atom_id: [prereq_atom_id, ...])
CROSS_SUBJECT_PREREQS: dict[str, list[str]] = {
    "ATOM_SCI_02": ["ATOM_KOR_09"],        # 디지털 탐구 활동 안전 수칙 ← 매체 소통 예절
    "ATOM_SOC_02": ["ATOM_KOR_09"],        # 장소감 표현과 디지털 공유 ← 매체 소통 예절
    "ATOM_SOC_10": ["ATOM_KOR_12", "ATOM_MATH_12"],  # 지역 변화 조사 보고서 ← 글 간추리기 + 길이(km) 측정
    "ATOM_SOC_12": ["ATOM_MOR_07"],        # 지능정보화 사회 ← AI 로봇 올바른 사용 원칙
    "ATOM_SCI_21": ["ATOM_KOR_22"],        # 갯벌 보전 홍보 자료 ← 출처 확인·신뢰성
    "ATOM_MATH_32": ["ATOM_KOR_22"],       # 자료 수집·표·그림그래프 ← 자료 신뢰성
    "ATOM_SCI_27": ["ATOM_MUS_08"],        # 감염병 예방 홍보 노래 ← 쉼표·셈여림 표현
}

THEME_DEFS: list[dict[str, Any]] = [
    {
        "id": "ADV_T01",
        "semester": 1,
        "plannedWeekStart": 1,
        "plannedWeekEnd": 4,
        "title": "나를 발견하고 안전하게 소통하는 우리 반",
        "drivingQuestion": "나는 어떤 강점과 감정을 지니고 있으며, 오프라인·디지털 공간에서 서로를 배려하며 안전하게 소통하려면 어떤 약속이 필요할까?",
        "color": "#0D9488",
        "memo": "1학기 시작 주기에 자아·가족·성실·안전·매체 예절과 국어 문장/독서·수학 덧셈뺄셈 기초를 통합해 학습 공동체 기반을 다집니다.",
        "atomIds": [
            "ATOM_MOR_01", "ATOM_MOR_02", "ATOM_MOR_03", "ATOM_MOR_04", "ATOM_MOR_05", "ATOM_MOR_06",
            "ATOM_KOR_01", "ATOM_KOR_02", "ATOM_KOR_05", "ATOM_KOR_06", "ATOM_KOR_09", "ATOM_KOR_10",
            "ATOM_SCI_01", "ATOM_SCI_02",
            "ATOM_MATH_01", "ATOM_MATH_02", "ATOM_MATH_03",
            "ATOM_SOC_01", "ATOM_SOC_02", "ATOM_SOC_03", "ATOM_SOC_04",
            "ATOM_MUS_01", "ATOM_MUS_02", "ATOM_MUS_04", "ATOM_MUS_06",
        ],
        "customActivities": [
            {"id": "ACT_T01_01", "kind": "INTRO", "title": "우리 반 디지털·안전 약속 워크숍", "hours": 1, "note": "국어 매체 예절과 과학 안전 수칙을 합쳐 학급 헌장 작성"},
            {"id": "ACT_T01_02", "kind": "PRESENTATION", "title": "나·우리 동네 소개 책·지도 전시", "hours": 1, "note": "독서 소개 카드와 살기 좋은 장소 제안 발표"},
        ],
    },
    {
        "id": "ADV_T02",
        "semester": 1,
        "plannedWeekStart": 5,
        "plannedWeekEnd": 8,
        "title": "힘·도형·움직임으로 설계하는 생활 도구",
        "drivingQuestion": "힘과 평면도형의 성질, 곱셈·나눗셈 계산을 활용해 우리 생활을 편리하게 돕는 도구를 어떻게 설계하고 생생하게 표현할 수 있을까?",
        "color": "#2563EB",
        "memo": "과학 힘·무게·지레와 수학 평면도형·곱셈·나눗셈을 묶고, 국어 감각적 표현·문단 쓰기와 음악 리듬·리코더 기초로 표현력을 확장합니다.",
        "atomIds": [
            "ATOM_SCI_03", "ATOM_SCI_04", "ATOM_SCI_05", "ATOM_SCI_06",
            "ATOM_MATH_04", "ATOM_MATH_05", "ATOM_MATH_06", "ATOM_MATH_07",
            "ATOM_MATH_08", "ATOM_MATH_09", "ATOM_MATH_10", "ATOM_MATH_11",
            "ATOM_KOR_03", "ATOM_KOR_04", "ATOM_KOR_07", "ATOM_KOR_08",
            "ATOM_MUS_03", "ATOM_MUS_05", "ATOM_MUS_07", "ATOM_MUS_08", "ATOM_MUS_09",
        ],
        "customActivities": [
            {"id": "ACT_T02_01", "kind": "INQUIRY", "title": "지레·도형 원리 적용 생활 도구 설계도", "hours": 2, "note": "직각삼각형·사각형과 지레 원리를 결합한 제작 활동"},
            {"id": "ACT_T02_02", "kind": "PRESENTATION", "title": "발명품 시연 및 감각적 설명 발표", "hours": 1, "note": "준언어·비언어적 표현으로 작품 소개"},
        ],
    },
    {
        "id": "ADV_T03",
        "semester": 1,
        "plannedWeekStart": 9,
        "plannedWeekEnd": 13,
        "title": "살아 숨 쉬는 생명과 숲의 한살이",
        "drivingQuestion": "동식물은 환경에 맞게 어떻게 살아가고 자라며, 우리가 관찰한 생명의 특징을 글과 음악·나눗셈 분수로 어떻게 기록하고 나눌 수 있을까?",
        "color": "#059669",
        "memo": "과학 동물·식물·한살이 탐구 전체와 국어 요약·인물 추론·편지·사실과 의견·쓰기 계획, 수학 분수 기초, 음악 감상·형식을 결합합니다.",
        "atomIds": [
            "ATOM_SCI_07", "ATOM_SCI_08", "ATOM_SCI_09", "ATOM_SCI_10", "ATOM_SCI_11", "ATOM_SCI_12",
            "ATOM_SCI_13", "ATOM_SCI_14", "ATOM_SCI_15",
            "ATOM_KOR_11", "ATOM_KOR_12", "ATOM_KOR_13", "ATOM_KOR_14", "ATOM_KOR_15", "ATOM_KOR_16",
            "ATOM_MATH_15", "ATOM_MATH_16",
            "ATOM_MUS_10",
        ],
        "customActivities": [
            {"id": "ACT_T03_01", "kind": "INQUIRY", "title": "배추흰나비·강낭콩 한살이 관찰 일지 제작", "hours": 2, "note": "사실과 의견을 구분하며 관찰 기록 간추리기"},
            {"id": "ACT_T03_02", "kind": "PRESENTATION", "title": "자연 모방 생활용품·숲 생태 전시회", "hours": 1, "note": "식물·동물의 특징을 활용한 아이디어 공유"},
        ],
    },
    {
        "id": "ADV_T04",
        "semester": 1,
        "plannedWeekStart": 14,
        "plannedWeekEnd": 17,
        "title": "시간과 거리를 재며 기록하는 우리 고장 시흥",
        "drivingQuestion": "과거에서 오늘날까지 이어진 시흥의 변화 모습을 길이·시간·소수와 역사 자료로 측정하고 기록해 안내 자료로 만들 수 있을까?",
        "color": "#D97706",
        "memo": "사회 시간·지역사·시흥 변화 조사와 수학 길이(mm·km)·초/시간·소수를 통합해 실제 고장 탐방·연표·조사 보고서로 연결합니다.",
        "atomIds": [
            "ATOM_MATH_12", "ATOM_MATH_13", "ATOM_MATH_14", "ATOM_MATH_17",
            "ATOM_SOC_05", "ATOM_SOC_06", "ATOM_SOC_07", "ATOM_SOC_08", "ATOM_SOC_09", "ATOM_SOC_10",
            "ATOM_KOR_17", "ATOM_KOR_18", "ATOM_KOR_19",
            "ATOM_MUS_11",
        ],
        "customActivities": [
            {"id": "ACT_T04_01", "kind": "INQUIRY", "title": "시흥 옛·오늘 거리 지도 및 가족 연표 탐방", "hours": 2, "note": "km·초 측정과 역사 증언·사진 조사 통합"},
            {"id": "ACT_T04_02", "kind": "PRESENTATION", "title": "우리 고장 변화 기록물 발표회", "hours": 1, "note": "지역 변화 보고서·영상 상영"},
        ],
    },
    {
        "id": "ADV_T05",
        "semester": 2,
        "plannedWeekStart": 18,
        "plannedWeekEnd": 21,
        "title": "AI 시대, 진짜 정보를 가려내는 디지털 탐정",
        "drivingQuestion": "인공지능과 통신수단이 바꾼 사회 속에서 믿을 만한 정보를 판별하고, 존중과 윤리를 지키며 소통하려면 어떻게 해야 할까?",
        "color": "#0284C7",
        "memo": "도덕 AI 윤리, 사회 저출산·지능정보화·통신 변화, 국어 출처 신뢰성·초상권·높임·대화 예절, 수학 곱셈·나눗셈 확장과 과학 물질 성질을 배치합니다.",
        "atomIds": [
            "ATOM_MOR_07", "ATOM_MOR_08",
            "ATOM_SOC_11", "ATOM_SOC_12", "ATOM_SOC_21", "ATOM_SOC_22", "ATOM_SOC_23",
            "ATOM_KOR_20", "ATOM_KOR_21", "ATOM_KOR_22", "ATOM_KOR_24", "ATOM_KOR_25",
            "ATOM_KOR_26", "ATOM_KOR_27",
            "ATOM_MATH_18", "ATOM_MATH_19", "ATOM_MATH_20", "ATOM_MATH_21", "ATOM_MATH_22",
            "ATOM_SCI_16", "ATOM_SCI_17", "ATOM_SCI_18",
        ],
        "customActivities": [
            {"id": "ACT_T05_01", "kind": "INTRO", "title": "AI 가짜 뉴스 판별 미션", "hours": 1, "note": "출처 확인·신뢰성 기준 적용 토의"},
            {"id": "ACT_T05_02", "kind": "PRESENTATION", "title": "신뢰 정보 4컷 카드 뉴스·물질 탐구 발표", "hours": 1, "note": "초상권·개인 정보 보호 점검 포함"},
        ],
    },
    {
        "id": "ADV_T06",
        "semester": 2,
        "plannedWeekStart": 22,
        "plannedWeekEnd": 25,
        "title": "둥근 지구와 다채로운 세계 문화 축제",
        "drivingQuestion": "둥근 지구 위의 바다·갯벌과 다양한 세계·전통 문화를 존중하며, 원의 성질과 분수·음악·어휘로 축제를 어떻게 기획할 수 있을까?",
        "color": "#4F46E5",
        "memo": "사회 세계화·문화 다양성·세시 풍속과 과학 지구·바다·갯벌, 수학 원·진/가/대분수, 음악 세계 민요·풍물·향발무·리코더 오른손을 통합합니다.",
        "atomIds": [
            "ATOM_SOC_13", "ATOM_SOC_14", "ATOM_SOC_15", "ATOM_SOC_16", "ATOM_SOC_17",
            "ATOM_SCI_19", "ATOM_SCI_20", "ATOM_SCI_21",
            "ATOM_MATH_23", "ATOM_MATH_24", "ATOM_MATH_25", "ATOM_MATH_26",
            "ATOM_KOR_28", "ATOM_KOR_29",
            "ATOM_MUS_12", "ATOM_MUS_13", "ATOM_MUS_14", "ATOM_MUS_17",
        ],
        "customActivities": [
            {"id": "ACT_T06_01", "kind": "INQUIRY", "title": "시흥 갯벌·세계 세시 풍속 비교 전시 준비", "hours": 2, "note": "국어사전 어휘 탐구와 컴퍼스 엠블럼 제작"},
            {"id": "ACT_T06_02", "kind": "PRESENTATION", "title": "우리 반 세계 문화·갯벌 보전 미니 축제", "hours": 1, "note": "세계 민요·리코더 합주 공연 포함"},
        ],
    },
    {
        "id": "ADV_T07",
        "semester": 2,
        "plannedWeekStart": 26,
        "plannedWeekEnd": 30,
        "title": "소리의 과학과 건강한 우리 반 음악회",
        "drivingQuestion": "소리의 성질과 감염병 예방 수칙, 교통 변화 문제를 탐구해 모두의 건강과 안전을 지키는 음악회와 이야기를 어떻게 만들 수 있을까?",
        "color": "#0F766E",
        "memo": "과학 소리·감염병과 음악 그림 악보·악곡 형식·합주·장단, 사회 교통 변화와 국어 이야기 감상·창작을 유기적으로 연결합니다.",
        "atomIds": [
            "ATOM_SCI_22", "ATOM_SCI_23", "ATOM_SCI_24", "ATOM_SCI_25", "ATOM_SCI_26", "ATOM_SCI_27",
            "ATOM_SOC_18", "ATOM_SOC_19", "ATOM_SOC_20",
            "ATOM_KOR_30", "ATOM_KOR_31",
            "ATOM_MUS_15", "ATOM_MUS_16", "ATOM_MUS_18", "ATOM_MUS_19", "ATOM_MUS_20",
        ],
        "customActivities": [
            {"id": "ACT_T07_01", "kind": "INQUIRY", "title": "30초 손 씻기 홍보 노래·그림 악보 창작", "hours": 2, "note": "소리의 세기·높낮이와 리듬 음절 적용"},
            {"id": "ACT_T07_02", "kind": "PRESENTATION", "title": "건강·안전 우리 반 어울림 음악회", "hours": 2, "note": "리코더·타악기·장구 합주 및 이야기 낭독"},
        ],
    },
    {
        "id": "ADV_T08",
        "semester": 2,
        "plannedWeekStart": 31,
        "plannedWeekEnd": 34,
        "title": "데이터로 지키는 물·생태 지속가능 캠페인",
        "drivingQuestion": "물·무게·자원 사용량을 직접 재어 그림그래프로 분석하고, 공감·공정·생명 존중의 가치를 담은 보고서로 공동체 실천을 이끌 수 있을까?",
        "color": "#B45309",
        "memo": "수학 들이·무게·그림그래프 데이터 분석, 도덕 공감·공정·생명 존중·생태 공생 전체, 국어 순서·방법 보고 글쓰기를 한 해의 피날레 캠페인으로 엮습니다.",
        "atomIds": [
            "ATOM_MATH_27", "ATOM_MATH_28", "ATOM_MATH_29", "ATOM_MATH_30", "ATOM_MATH_31", "ATOM_MATH_32",
            "ATOM_MOR_09", "ATOM_MOR_10", "ATOM_MOR_11", "ATOM_MOR_12",
            "ATOM_MOR_13", "ATOM_MOR_14", "ATOM_MOR_15", "ATOM_MOR_16",
            "ATOM_KOR_23",
        ],
        "customActivities": [
            {"id": "ACT_T08_01", "kind": "INQUIRY", "title": "우리 반 물·플라스틱 사용량 실측 프로젝트", "hours": 2, "note": "들이·무게 측정 후 그림그래프로 시각화"},
            {"id": "ACT_T08_02", "kind": "PRESENTATION", "title": "지속가능 생태 공생 캠페인·보고서 공유회", "hours": 2, "note": "전 학년 실천 제안서 배포"},
        ],
    },
]


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def check_dag(atoms: list[dict[str, Any]]) -> None:
    ids = {a["id"] for a in atoms}
    indeg = {aid: 0 for aid in ids}
    adj: dict[str, list[str]] = {aid: [] for aid in ids}
    for a in atoms:
        for p in a.get("prerequisiteAtomIds", []):
            if p not in ids:
                raise ValueError(f"미존재 선수 원자 ID: {p} (in {a['id']})")
            adj[p].append(a["id"])
            indeg[a["id"]] += 1
    q = deque([aid for aid, d in indeg.items() if d == 0])
    visited = 0
    while q:
        cur = q.popleft()
        visited += 1
        for nxt in adj[cur]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                q.append(nxt)
    if visited != len(ids):
        raise ValueError(f"DAG 순환 감지! visited={visited}, total={len(ids)}")


def main() -> None:
    units = load_json(ROOT / "data" / "units.json")
    standards = load_json(ROOT / "data" / "standards.json")
    all_unit_ids = {u["id"] for u in units}
    all_std_ids = {s["id"] for s in standards}
    g3_std_ids = {sid for u in units for sid in u.get("standardIds", [])}
    all_lesson_ids = {
        f"{u['id']}_L{idx + 1:02d}"
        for u in units
        for idx, _ in enumerate(u.get("lessons", []))
    }

    atoms: list[dict[str, Any]] = []
    for fn in SUBJECT_FILES:
        part = load_json(EXTRACTED_DIR / fn)
        atoms.extend(part)

    # 교차 위계 추가 (중복 없이)
    atom_map = {a["id"]: a for a in atoms}
    if len(atom_map) != len(atoms):
        raise ValueError("중복된 원자 ID가 존재합니다!")

    for target_id, prereqs in CROSS_SUBJECT_PREREQS.items():
        if target_id not in atom_map:
            raise ValueError(f"교차 위계 대상 미존재: {target_id}")
        cur = list(atom_map[target_id].get("prerequisiteAtomIds", []))
        for pid in prereqs:
            if pid not in atom_map:
                raise ValueError(f"교차 위계 선수 미존재: {pid}")
            if pid not in cur:
                cur.append(pid)
        atom_map[target_id]["prerequisiteAtomIds"] = cur

    # 무결성 검증
    check_dag(atoms)
    covered_units = set()
    covered_stds = set()
    for a in atoms:
        if a["sourceUnitId"] not in all_unit_ids:
            raise ValueError(f"미존재 원단원 ID: {a['sourceUnitId']}")
        covered_units.add(a["sourceUnitId"])
        for lid in a["sourceLessonIds"]:
            if lid not in all_lesson_ids:
                raise ValueError(f"미존재 원차시 ID: {lid} ({a['id']})")
        for sid in a["standardIds"]:
            if sid not in all_std_ids:
                raise ValueError(f"미존재 성취기준 ID: {sid} ({a['id']})")
            covered_stds.add(sid)
        if not isinstance(a["coreHours"], int) or a["coreHours"] < 1:
            raise ValueError(f"잘못된 coreHours: {a['id']} -> {a['coreHours']}")

    missing_units = all_unit_ids - covered_units
    missing_stds = g3_std_ids - covered_stds
    if missing_units:
        raise ValueError(f"누락 단원: {sorted(missing_units)}")
    if missing_stds:
        raise ValueError(f"누락 3학년 성취기준: {sorted(missing_stds)}")

    # 8대 주제 분할 배당 검증 (누락 0, 중복 0, 위계 역전 0)
    seen_atoms: dict[str, str] = {}
    mod_week_by_atom: dict[str, tuple[int, str]] = {}
    templates: list[dict[str, Any]] = []
    for td in THEME_DEFS:
        for aid in td["atomIds"]:
            if aid not in atom_map:
                raise ValueError(f"주제 {td['id']}에 미존재 원자: {aid}")
            if aid in seen_atoms:
                raise ValueError(f"원자 중복 배당: {aid} ({seen_atoms[aid]} & {td['id']})")
            seen_atoms[aid] = td["id"]
            mod_week_by_atom[aid] = (td["plannedWeekStart"], td["id"])
        templates.append({
            "id": td["id"],
            "semester": td["semester"],
            "plannedWeekStart": td["plannedWeekStart"],
            "plannedWeekEnd": td["plannedWeekEnd"],
            "title": td["title"],
            "drivingQuestion": td["drivingQuestion"],
            "atomIds": td["atomIds"],
            "customActivities": td["customActivities"],
            "color": td["color"],
            "driveFolderId": None,
            "driveFolderUrl": None,
            "memo": td["memo"],
        })

    unassigned = set(atom_map.keys()) - set(seen_atoms.keys())
    if unassigned:
        raise ValueError(f"미배당 원자 발견 ({len(unassigned)}): {sorted(unassigned)}")

    inversions = []
    for a in atoms:
        tw, tm = mod_week_by_atom[a["id"]]
        for pid in a.get("prerequisiteAtomIds", []):
            pw, pm = mod_week_by_atom[pid]
            if pw > tw:
                inversions.append((pid, atom_map[pid]["title"], pm, pw, "->", a["id"], a["title"], tm, tw))
    if inversions:
        for inv in inversions:
            print("INVERSION:", inv)
        raise ValueError(f"선수 위계 역전 {len(inversions)}건 발견!")

    save_json(ROOT / "data" / "content_atoms.json", atoms)
    save_json(ROOT / "data" / "advanced_templates.json", templates)
    save_json(ROOT / "data" / "advanced_modules.json", templates)

    total_core = sum(a["coreHours"] for a in atoms)
    total_act = sum(sum(act["hours"] for act in t["customActivities"]) for t in templates)
    print(f"OK! atoms={len(atoms)}, units={len(covered_units)}/{len(all_unit_ids)}, g3_stds={len(covered_stds & g3_std_ids)}/{len(g3_std_ids)}")
    print(f"totalCoreHours={total_core}h, customActivityHours={total_act}h, totalPlanned={total_core + total_act}h, inversions=0")
    for t in templates:
        ch = sum(atom_map[aid]["coreHours"] for aid in t["atomIds"])
        ah = sum(act["hours"] for act in t["customActivities"])
        subjs = sorted({atom_map[aid]["subject"] for aid in t["atomIds"]})
        print(f"  {t['id']} ({t['plannedWeekStart']:02d}~{t['plannedWeekEnd']:02d}주) {t['title']}: {len(t['atomIds'])}원자, {ch}+{ah}={ch+ah}h, 교과={','.join(subjs)}")


if __name__ == "__main__":
    main()
