"""
raw_docs/textbooks_3rd/ 에 다운로드된 6개 교과(국어·수학·사회·과학·도덕·음악) 학생용 교과서에서
1) PyMuPDF(fitz)로 페이지별 텍스트·이미지/드로잉 밀도를 추출해 scratch/.../<subject>/text_dump.json 저장
2) 사회 지역화 PPTX(2026 우리 고장 시흥.pptx) 슬라이드 텍스트를 scratch/.../사회/siheung_pptx.json 저장
3) 표지/목차/도입 + 표·그래프·지도·측정기구·요약보고서 등 시각 검수 후보 페이지를 선별해 PNG(115 DPI) 렌더링
4) 전체 요약 manifest.json 생성

실행: python3 -B -u scripts/preprocess_textbooks.py
"""
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
import fitz  # PyMuPDF

ROOT_DIR = Path(__file__).resolve().parent.parent
TB_ROOT = ROOT_DIR / "raw_docs" / "textbooks_3rd"
MANIFEST_IN = TB_ROOT / "_manifest.json"
OUT_ROOT = Path("/Users/gimsong-yeon/.gemini/antigravity/brain/d19d0276-3294-417e-be6e-f6082884c0f7/scratch/textbook_analysis")

SIGNAL_KEYWORDS = [
    ("그림그래프", 8), ("막대그래프", 8), ("꺾은선", 6), ("그래프", 6),
    ("눈금실린더", 9), ("전자저울", 9), ("비커", 6), ("저울", 6), ("눈금", 6), ("실린더", 7),
    ("mL", 7), ("ml", 6), ("kg", 5), ("km", 5), ("mm", 5), ("cm", 4), ("(g)", 6), (" g", 3), ("(L)", 6),
    ("들이", 7), ("무게", 6), ("부피", 6), ("각도", 5), ("직각", 6), ("원주", 4), ("분수", 5), ("소수", 5),
    ("방위표", 9), ("방위", 7), ("축척", 9), ("범례", 8), ("기호", 5), ("지도", 6), ("백지도", 8),
    ("요약", 7), ("중심 문장", 8), ("중심 생각", 8), ("보고서", 7), ("관찰 일지", 7), ("기록", 4),
    ("설득", 6), ("근거", 6), ("의견", 5), ("토의", 5), ("발표", 4), ("조사", 4), ("인터뷰", 5),
    ("표", 3), ("도표", 6), ("차시", 4), ("실험", 5), ("관찰", 4), ("측정", 6), ("비교", 3), ("분류", 3),
    ("시흥", 5), ("단원", 2), ("준비물", 3),
]

RENDER_DPI = 115


def safe_stem(name: str) -> str:
    stem = Path(name).stem
    stem = re.sub(r"[^\w가-힣-]+", "_", stem).strip("_")
    return stem[:70]


def page_budget(subject: str, name: str, folder: str, total_pages: int) -> int:
    if total_pages <= 2:
        return total_pages
    if subject == "수학":
        if "익힘" in name:
            return 2
        if "준비물" in name or "핵심개념" in name:
            return 2
        return min(5, total_pages)
    if subject == "국어":
        if "활동" in folder or "활동" in name:
            return 2
        if "붙임" in name or "글씨쓰기" in name:
            return 1
        return min(4, total_pages)
    if subject == "사회":
        if "활동자료" in name:
            return min(10, total_pages)
        return min(14, total_pages)
    if subject == "과학":
        if "실험관찰" in name:
            return min(6, total_pages)
        return min(5, total_pages)
    if subject == "도덕":
        return 1 if total_pages <= 4 else 2
    if subject == "음악":
        return min(6, total_pages)
    return min(4, total_pages)


def score_page(text: str, img_cnt: int, draw_cnt: int, pno: int, total: int) -> tuple[int, list[str]]:
    hits = []
    score = 0
    for kw, w in SIGNAL_KEYWORDS:
        if kw in text:
            score += w
            hits.append(kw.strip())
    if draw_cnt > 120:
        score += 5
    elif draw_cnt > 50:
        score += 3
    if img_cnt >= 4:
        score += 3
    # 1~2쪽은 표지/도입이므로 별도 고정 포함
    if pno in (1, 2):
        score += 2
    return score, hits


def extract_pptx(pptx_path: Path, out_json: Path) -> dict:
    slides = []
    ns = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
    with zipfile.ZipFile(pptx_path, "r") as zf:
        slide_names = [n for n in zf.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)]
        slide_names.sort(key=lambda n: int(re.search(r"slide(\d+)\.xml", n).group(1)))
        for sname in slide_names:
            idx = int(re.search(r"slide(\d+)\.xml", sname).group(1))
            xml_bytes = zf.read(sname)
            root = ET.fromstring(xml_bytes)
            texts = [el.text.strip() for el in root.findall(".//a:t", ns) if el.text and el.text.strip()]
            slides.append({
                "slideNo": idx,
                "text": " ".join(texts),
                "lines": texts,
            })
    result = {
        "fileName": pptx_path.name,
        "slideCount": len(slides),
        "slides": slides,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return result


def main():
    if not MANIFEST_IN.exists():
        raise FileNotFoundError(f"Missing manifest: {MANIFEST_IN}")

    tb_manifest = json.loads(MANIFEST_IN.read_text(encoding="utf-8"))
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    summary = {"subjects": {}}

    for subj, files in tb_manifest.items():
        subj_out = OUT_ROOT / subj
        pages_dir = subj_out / "pages"
        pages_dir.mkdir(parents=True, exist_ok=True)

        dump_files = []
        rendered_pngs = []
        scanned_warnings = []
        total_pages_subj = 0

        print(f"\n=== [{subj}] 전처리 시작 ({len(files)}개 파일) ===", flush=True)
        for entry in files:
            fpath = ROOT_DIR / entry["path"]
            fname = entry["name"]
            folder = entry.get("folder", "")
            ext = fpath.suffix.lower()

            if ext == ".pptx":
                pptx_info = extract_pptx(fpath, subj_out / "siheung_pptx.json")
                print(f"  [PPTX] {fname}: {pptx_info['slideCount']} slides extracted", flush=True)
                summary["subjects"].setdefault(subj, {})
                dump_files.append({
                    "name": fname,
                    "folder": folder,
                    "type": "pptx",
                    "slideCount": pptx_info["slideCount"],
                    "jsonPath": str(subj_out / "siheung_pptx.json"),
                })
                continue

            if ext != ".pdf":
                continue

            doc = fitz.open(fpath)
            n_pages = len(doc)
            total_pages_subj += n_pages
            pages_data = []
            scored = []
            total_chars = 0

            for p_idx in range(n_pages):
                pno = p_idx + 1
                page = doc[p_idx]
                txt = page.get_text("text") or ""
                txt_clean = re.sub(r"\s+", " ", txt).strip()
                c_len = len(txt_clean)
                total_chars += c_len
                img_cnt = len(page.get_images(full=False))
                try:
                    draw_cnt = len(page.get_drawings())
                except Exception:
                    draw_cnt = 0
                sc, hits = score_page(txt_clean, img_cnt, draw_cnt, pno, n_pages)
                pages_data.append({
                    "page": pno,
                    "charCount": c_len,
                    "imageCount": img_cnt,
                    "drawingCount": draw_cnt,
                    "score": sc,
                    "hits": hits[:10],
                    "text": txt_clean,
                })
                scored.append((sc, pno))

            avg_chars = total_chars / max(1, n_pages)
            likely_scanned = avg_chars < 40
            if likely_scanned:
                scanned_warnings.append({"file": fname, "pages": n_pages, "avgChars": round(avg_chars, 1)})

            budget = page_budget(subj, fname, folder, n_pages)
            selected = set()
            # 표지/도입 고정 (단, budget >= 2면 1,2쪽; budget >= 3이면 3쪽도 고려)
            if n_pages >= 1 and budget >= 1:
                selected.add(1)
            if n_pages >= 2 and budget >= 2:
                selected.add(2)
            # 나머지 budget은 점수 순 (도덕 등 1쪽짜리 제외)
            for sc, pno in sorted(scored, key=lambda x: (-x[0], x[1])):
                if len(selected) >= budget:
                    break
                selected.add(pno)
            # 사회·과학 대단원 PDF에서 중간/후반부 페이지가 전혀 없으면 균등 보강
            selected_sorted = sorted(selected)

            stem = f"{safe_stem(folder)}_{safe_stem(fname)}" if folder else safe_stem(fname)
            file_pngs = []
            for pno in selected_sorted:
                pix = doc[pno - 1].get_pixmap(dpi=RENDER_DPI)
                out_png = pages_dir / f"{stem}_p{pno:03d}.png"
                pix.save(str(out_png))
                file_pngs.append({"page": pno, "png": str(out_png), "hits": pages_data[pno - 1]["hits"]})
                rendered_pngs.append(str(out_png))

            doc.close()
            dump_files.append({
                "name": fname,
                "folder": folder,
                "type": "pdf",
                "pageCount": n_pages,
                "avgCharsPerPage": round(avg_chars, 1),
                "isLikelyScanned": likely_scanned,
                "renderedPages": file_pngs,
                "pages": pages_data,
            })

        dump_path = subj_out / "text_dump.json"
        dump_path.write_text(json.dumps({"subject": subj, "files": dump_files}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        summary["subjects"][subj] = {
            "fileCount": len(dump_files),
            "totalPages": total_pages_subj,
            "renderedPngCount": len(rendered_pngs),
            "scannedWarnings": scanned_warnings,
            "textDumpPath": str(dump_path),
            "pagesDir": str(pages_dir),
        }
        print(f"  [DONE] {subj}: files={len(dump_files)}, pages={total_pages_subj}, PNGs={len(rendered_pngs)}, scanned={len(scanned_warnings)}", flush=True)

    manifest_out = OUT_ROOT / "manifest.json"
    manifest_out.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n=== 전처리 완료 -> {manifest_out} ===", flush=True)


if __name__ == "__main__":
    main()
