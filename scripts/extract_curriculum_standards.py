"""
현행 2022 개정 교육과정 각론 PDF 9종(raw_docs/curriculum_2022/)에서
초등학교 3~4학년군 성취기준([4XX00-00]) 전량과 영역별 핵심 아이디어·내용 요소(지식·이해 / 과정·기능 / 가치·태도)를
결정론적으로 추출해 data/standards.json에 저장한다.

또한 data/sources.json이 이미 존재하면 각 교과 원문의 driveUrl을 주입하고 standardCount를 갱신한다.
실행: python3 -B scripts/extract_curriculum_standards.py
"""
import json
import re
import sys
from pathlib import Path
import fitz  # PyMuPDF

ROOT_DIR = Path(__file__).resolve().parent.parent
CURR_DIR = ROOT_DIR / "raw_docs" / "curriculum_2022"
FRAMEWORKS_PATH = ROOT_DIR / "data" / "curriculum_frameworks.json"
STANDARDS_PATH = ROOT_DIR / "data" / "standards.json"
SOURCES_PATH = ROOT_DIR / "data" / "sources.json"
UNITS_PATH = ROOT_DIR / "data" / "units.json"

SUBJECT_SPECS = [
    {
        "subject": "국어",
        "code": "국",
        "fileName": "05_[별책5]_국어과_교육과정.pdf",
        "noticeNo": "교육부 고시 제2022-33호",
        "stdPageRange": (25, 36),
        "tablePages": list(range(13, 19)),
        "domains": {
            "01": "듣기·말하기",
            "02": "읽기",
            "03": "쓰기",
            "04": "문법",
            "05": "문학",
            "06": "매체",
        },
    },
    {
        "subject": "도덕",
        "code": "도",
        "fileName": "06_[별책6]_도덕과_교육과정.pdf",
        "noticeNo": "교육부 고시 제2022-33호",
        "stdPageRange": (16, 22),
        "tablePages": [13, 14, 15, 16],
        "domains": {
            "01": "자신과의 관계",
            "02": "타인과의 관계",
            "03": "사회·공동체와의 관계",
            "04": "자연·초월과의 관계",
        },
    },
    {
        "subject": "사회",
        "code": "사",
        "fileName": "07_[별책7]_사회과_교육과정(제2024-3호).pdf",
        "noticeNo": "국가교육위원회 고시 제2024-3호",
        "stdPageRange": (24, 34),
        "tablePages": [15, 16, 17, 18, 19, 20, 21, 22, 23],
        "domains": {
            "01": "지리 인식",
            "02": "장소와 지역",
            "03": "자연환경과 인간생활",
            "04": "인문환경과 인간생활",
            "05": "지속가능한 세계",
            "06": "역사 일반",
            "07": "지역사",
            "08": "정치",
            "09": "법",
            "10": "경제",
            "11": "사회·문화",
        },
    },
    {
        "subject": "수학",
        "code": "수",
        "fileName": "08_[별책8]_수학과_교육과정.pdf",
        "noticeNo": "교육부 고시 제2022-33호",
        "stdPageRange": (22, 31),
        "tablePages": [13, 14, 15, 16],
        "domains": {
            "01": "수와 연산",
            "02": "변화와 관계",
            "03": "도형과 측정",
            "04": "자료와 가능성",
        },
    },
    {
        "subject": "과학",
        "code": "과",
        "fileName": "09_[별책9]_과학과_교육과정.pdf",
        "noticeNo": "교육부 고시 제2022-33호",
        "stdPageRange": (18, 32),
        "tablePages": [13, 14, 15, 16, 17],
        "domains": {
            "01": "힘과 우리 생활",
            "02": "동물의 생활",
            "03": "식물의 생활",
            "04": "생물의 한살이",
            "05": "물체와 물질",
            "06": "지구와 바다",
            "07": "소리의 성질",
            "08": "감염병과 건강한 생활",
            "09": "자석의 이용",
            "10": "물의 상태 변화",
            "11": "땅의 변화",
            "12": "다양한 생물과 우리 생활",
            "13": "밤하늘 관찰",
            "14": "생물과 환경",
            "15": "여러 가지 기체",
            "16": "기후변화와 우리 생활",
        },
    },
    {
        "subject": "체육",
        "code": "체",
        "fileName": "11_[별책11]_체육과_교육과정.pdf",
        "noticeNo": "교육부 고시 제2022-33호",
        "stdPageRange": (15, 22),
        "tablePages": [13, 14, 15],
        "domains": {
            "01": "운동",
            "02": "스포츠",
            "03": "표현",
        },
    },
    {
        "subject": "음악",
        "code": "음",
        "fileName": "12_[별책12]_음악과_교육과정(제2024-3호).pdf",
        "noticeNo": "국가교육위원회 고시 제2024-3호",
        "stdPageRange": (14, 19),
        "tablePages": [14, 15],
        "domains": {
            "01": "연주",
            "02": "감상",
            "03": "창작",
        },
    },
    {
        "subject": "미술",
        "code": "미",
        "fileName": "13_[별책13]_미술과_교육과정.pdf",
        "noticeNo": "교육부 고시 제2022-33호",
        "stdPageRange": (13, 18),
        "tablePages": [12, 13],
        "domains": {
            "01": "미적 체험",
            "02": "표현",
            "03": "감상",
        },
    },
    {
        "subject": "영어",
        "code": "영",
        "fileName": "14_[별책14]_영어과_교육과정(제2024-3호).pdf",
        "noticeNo": "국가교육위원회 고시 제2024-3호",
        "stdPageRange": (15, 20),
        "tablePages": [13, 14],
        "domains": {
            "01": "이해",
            "02": "표현",
        },
    },
]


def clean_text(s: str) -> str:
    s = s.replace("\u22c5", "·").replace("\u00b7", "·").replace("\u2024", "·")
    s = s.replace("\u2013", "-").replace("\u2014", "-").replace("\u2212", "-")
    s = s.replace("\xa0", " ").replace("\r", " ")
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n+", " ", s)
    return s.strip()


def clean_standard_body(s: str) -> str:
    s = clean_text(s)
    # 5~6학년군 / 1~2학년군 성취기준이 한 줄에 붙어 들어온 경우 절단
    s = re.split(r"\s*\[[1256][국도사수과체음미영]\d{2}-\d{2}\]", s)[0]
    # 과학 `<탐구 활동>` 등 뒷꼬리 제거
    s = re.split(r"\s*<탐구\s*활동>|\s*\[탐구\s*활동\]", s)[0]
    # 수학 PDF 글꼴 매핑 잔여 특수문자(한글 음절 PUA 오매핑: 숕, 순, 숝, 숦, 숧 등) 소제목 꼬리 제거
    s = re.sub(r"\s+(?:[숐-숿]|수)\s+[가-힣0-9·\s]{1,18}$", "", s)
    s = re.sub(r"\s+[숐-숿]+$", "", s)
    # 흔한 한글 어절 내 1글자 줄바꿈 공백 보정 (PDF 추출 특유)
    for broken, fixed in [
        ("탐 색한다", "탐색한다"), ("파 악한다", "파악한다"), ("설 명한다", "설명한다"),
        ("이해 한다", "이해한다"), ("구분 한다", "구분한다"), ("표현 한다", "표현한다"),
        ("비교 한다", "비교한다"), ("정리 한다", "정리한다"), ("조사 한다", "조사한다"),
        ("활용 한다", "활용한다"), ("둔각 삼각형", "둔각삼각형"), ("예각 삼각형", "예각삼각형"),
        ("직각 삼각형", "직각삼각형"), ("탐색 하여", "탐색하여"), ("필요 성을", "필요성을"),
        ("설명 한다", "설명한다"), ("합 리적", "합리적"), ("설 명할", "설명할"), ("비교 할", "비교할"),
        ("기른다 .", "기른다."), ("있다 .", "있다."), ("한다 .", "한다."),
    ]:
        s = s.replace(broken, fixed)
    return s.strip()


def load_verified_frameworks() -> dict:
    """시각 검수로 확정한 단일 진실 공급원(data/curriculum_frameworks.json)을 로드한다."""
    if not FRAMEWORKS_PATH.exists():
        print(f"[ERROR] 내용 체계 기준 파일이 없습니다: {FRAMEWORKS_PATH}", file=sys.stderr)
        sys.exit(1)
    data = json.loads(FRAMEWORKS_PATH.read_text(encoding="utf-8"))
    if not isinstance(data.get("subjects"), dict):
        print(f"[ERROR] curriculum_frameworks.json 형식이 올바르지 않습니다.", file=sys.stderr)
        sys.exit(1)
    return data["subjects"]


def resolve_framework(frameworks: dict, subject: str, domain: str) -> dict:
    """(subject, domain)에 대응하는 3~4학년군 핵심 아이디어와 내용 요소를 반환한다. 미매핑 시 즉시 실패."""
    subj_fw = frameworks.get(subject)
    if not subj_fw:
        print(f"[ERROR] 미등록 교과: {subject}", file=sys.stderr)
        sys.exit(1)
    domain_map = subj_fw.get("domainMap", {})
    mapping = domain_map.get(domain)
    if not mapping:
        print(f"[ERROR] 미매핑 영역: ({subject}, {domain})", file=sys.stderr)
        sys.exit(1)

    areas_dict = subj_fw.get("areas", {})
    area_names = mapping.get("areas", [])
    topic_names = mapping.get("knowledgeTopics")

    core_ideas: list[str] = []
    knowledge: list[str] = []
    process: list[str] = []
    value: list[str] = []

    def _extend_unique(dst: list[str], items: list[str]):
        for item in items:
            if item not in dst:
                dst.append(item)

    for area_name in area_names:
        area = areas_dict.get(area_name)
        if not area:
            print(f"[ERROR] 미등록 영역 테이블: ({subject}, {area_name})", file=sys.stderr)
            sys.exit(1)
        ci = area.get("coreIdea", "").strip()
        if ci and ci not in core_ideas:
            core_ideas.append(ci)

        elems = area.get("elements", {})
        if topic_names is not None and "knowledgeByTopic" in area:
            k_by_topic = area["knowledgeByTopic"]
            for t in topic_names:
                if t in k_by_topic:
                    _extend_unique(knowledge, k_by_topic[t])
        else:
            _extend_unique(knowledge, elems.get("knowledge", []))

        _extend_unique(process, elems.get("process", []))
        _extend_unique(value, elems.get("value", []))

    return {
        "coreIdea": "\n".join(core_ideas),
        "elements": {
            "knowledge": knowledge,
            "process": process,
            "value": value,
        },
    }


def extract_standards_for_subject(spec: dict, drive_url: str | None, frameworks: dict) -> list[dict]:
    pdf_path = CURR_DIR / spec["fileName"]
    doc = fitz.open(pdf_path)
    code_ch = spec["code"]
    start_p, end_p = spec["stdPageRange"]

    # 페이지 텍스트 합치기 (머리글/쪽번호 제거)
    chunks = []
    for pno in range(start_p, min(end_p, len(doc)) + 1):
        lines = doc[pno - 1].get_text("text").splitlines()
        filtered = []
        for idx, line in enumerate(lines):
            stripped = line.strip()
            if idx <= 1 and (stripped.endswith("교육과정") or stripped.isdigit()):
                continue
            filtered.append(stripped.replace("\u2013", "-").replace("\u2014", "-").replace("\u2212", "-"))
        chunks.append("\n".join(filtered))
    full_text = "\n".join(chunks)

    # 영역명 매핑 보강 (실제 섹션 헤더 `(1) ...` 스캔)
    heading_by_dom_code: dict[str, str] = {}
    for m in re.finditer(rf"(?m)^\(\d+\)\s*([^\n]+?)\n(?:\s*\[4{code_ch}(\d{{2}})-\d{{2}}\])", full_text):
        h_name = clean_text(m.group(1))
        d_code = m.group(2)
        if d_code not in heading_by_dom_code and len(h_name) <= 30:
            heading_by_dom_code[d_code] = h_name

    # 성취기준 추출 (줄바꿈으로 이어진 문장 병합)
    found: dict[str, dict] = {}
    lines = full_text.splitlines()
    std_start_re = re.compile(rf"^(\[4{code_ch}(\d{{2}})-(\d{{2}})\])\s*(.*)$")
    stop_re = re.compile(
        r"^(?:\(\s*[가나다라마]\s*\)|성취기준\s*해설|성취기준\s*적용|•|※|▶|\(\d+\)\s*\S|\[초등학교|\[5[∼~-]6|3\.\s*교수|2\.\s*내용|1\.\s*성격|\[\d{1,2}\]\s|표\s*\d)"
    )

    in_explanation = False
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        # 해설 영역 진입/탈출 감지
        if re.match(r"^\(\s*가\s*\)\s*성취기준\s*해설", line):
            in_explanation = True
            i += 1
            continue
        if in_explanation:
            # 해설 내부가 아닌 새 성취기준 줄이 나오면 즉시 해설 모드 해제
            if re.match(r"^\(\d+\)\s+\S", line) or (
                std_start_re.match(line) and "이 성취기준은" not in line and not line.startswith("•")
            ):
                in_explanation = False
            elif re.match(r"^\[5[∼~-]6|^\[초등학교\s*5", line):
                break
            else:
                i += 1
                continue

        if re.match(r"^\[초등학교\s*5|^\[5[∼~-]6", line):
            break

        m = std_start_re.match(line)
        if m:
            std_id, dom_code, _seq, rest = m.group(1), m.group(2), m.group(3), m.group(4)
            # 해설의 `• [4국01-01]`는 이미 `•` 필터에 걸려 무시되지만, 한 번 더 `이 성취기준은`으로 거른다.
            text_parts = [rest] if rest else []
            j = i + 1
            while j < len(lines):
                nxt = lines[j].strip()
                if not nxt:
                    break
                if std_start_re.match(nxt) or stop_re.match(nxt):
                    break
                # 해설 문장 유입 방지
                if nxt.startswith("이 성취기준은"):
                    text_parts = []
                    break
                # 다음 단원 숫자 코드/페이지 번호 단독 줄 건너뛰기
                if nxt.isdigit():
                    j += 1
                    continue
                text_parts.append(nxt)
                j += 1
                if nxt.endswith(("한다.", "있다.", "익힌다.", "알고 있다.", "기른다.", "나타낸다.", "표현한다.", "탐구한다.", "이해한다.", "실천한다.", "비교한다.", "파악한다.", "해석한다.", "설득한다.", "요약한다.", "측정한다.", "설명한다.", "감상한다.", "발표한다.", "제작한다.", "참여한다.", "존중한다.", "가진다.", "갖는다.", "다룬다.", "읽는다.", "쓴다.", "듣는다.", "말한다.", "묻는다.", "답한다.", "구한다.", "찾는다.", "살핀다.", "배운다.", "된다.", "다진다.", "적용한다.", "활용한다.", "식별한다.", "구별한다.")):
                    # 다음 줄이 조사나 이어지는 문장이 아닌 새 항목일 수 있음
                    if j < len(lines) and (std_start_re.match(lines[j].strip()) or stop_re.match(lines[j].strip())):
                        break
            joined = clean_standard_body(
                "".join(
                    p if (p.endswith("-") or idx == 0)
                    else (" " + p if not p.startswith((",", ".", ")")) and not text_parts[idx - 1].endswith(("(", "·")) else p)
                    for idx, p in enumerate(text_parts)
                )
            )
            # 한글 줄바꿈 공백 정리
            joined = re.sub(r"\s+([,.·):;])", r"\1", joined)
            joined = re.sub(r"([(\[])\s+", r"\1", joined)

            if joined and not joined.startswith("이 성취기준은") and std_id not in found:
                domain_name = heading_by_dom_code.get(dom_code) or spec["domains"].get(dom_code, spec["subject"])
                fw = resolve_framework(frameworks, spec["subject"], domain_name)
                found[std_id] = {
                    "id": std_id,
                    "subject": spec["subject"],
                    "gradeBand": "3-4학년군",
                    "domain": domain_name,
                    "coreIdea": fw["coreIdea"],
                    "text": joined,
                    "elements": fw["elements"],
                    "noticeNo": spec["noticeNo"],
                    "sourceFile": f"raw_docs/curriculum_2022/{spec['fileName']}",
                    "driveUrl": drive_url,
                }
            i = j
            continue
        i += 1

    # 누락된 코드 확인
    all_codes = set()
    for pno in range(start_p, min(end_p, len(doc)) + 1):
        norm_p = doc[pno - 1].get_text("text").replace("\u2013", "-").replace("\u2014", "-").replace("\u2212", "-")
        all_codes.update(re.findall(rf"\[4{code_ch}\d{{2}}-\d{{2}}\]", norm_p))
    missing = sorted(all_codes - set(found.keys()))
    if missing:
        print(f"  [WARN] {spec['subject']} 미추출 코드: {missing}")

    doc.close()
    return [found[k] for k in sorted(found.keys())]


def main():
    frameworks = load_verified_frameworks()
    drive_urls_by_subject: dict[str, str] = {}
    sources = None
    if SOURCES_PATH.exists():
        sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
        for d in sources.get("curriculumDocs", []):
            if d.get("driveUrl"):
                drive_urls_by_subject[d["subject"]] = d["driveUrl"]

    all_standards: list[dict] = []
    counts_by_subject: dict[str, int] = {}

    for spec in SUBJECT_SPECS:
        subj = spec["subject"]
        items = extract_standards_for_subject(spec, drive_urls_by_subject.get(subj), frameworks)
        counts_by_subject[subj] = len(items)
        all_standards.extend(items)
        ci_ok = sum(1 for x in items if x["coreIdea"])
        el_ok = sum(1 for x in items if x["elements"]["knowledge"] or x["elements"]["process"])
        print(f"[OK] {subj}: {len(items)}개 (coreIdea={ci_ok}, elements={el_ok})")

    STANDARDS_PATH.write_text(json.dumps(all_standards, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n총 {len(all_standards)}개 성취기준 저장 -> {STANDARDS_PATH}")

    # sources.json standardCount 갱신
    if sources is not None:
        for d in sources.get("curriculumDocs", []):
            if d["subject"] in counts_by_subject:
                d["standardCount"] = counts_by_subject[d["subject"]]
        SOURCES_PATH.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"sources.json standardCount 갱신 완료 -> {SOURCES_PATH}")

    # units.json 매칭 확인
    if UNITS_PATH.exists():
        units = json.loads(UNITS_PATH.read_text(encoding="utf-8"))
        std_ids = {s["id"] for s in all_standards}
        print("\n=== units.json standardIds 호환성 검사 ===")
        for u in units:
            missing = [sid for sid in u.get("standardIds", []) if sid not in std_ids]
            status = "OK" if not missing else f"MISMATCH {missing}"
            print(f"  {u['id']} ({u['subject']} {u['title']}): {u.get('standardIds')} -> {status}")


if __name__ == "__main__":
    main()
