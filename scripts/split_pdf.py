"""
원본 대용량 교과서 PDF를 단원별 경량 PDF로 분할하는 로컬 무료 스크립트 (AI API 호출 없음)
사용법:
  pip install pypdf
  python scripts/split_pdf.py raw_docs/사회3-1.pdf split_units/soc_s1_u03.pdf 86 109
"""
import sys
from pathlib import Path

def split_pdf(src_path: str, out_path: str, start_page: int, end_page: int) -> None:
    try:
        from pypdf import PdfReader, PdfWriter
    except ImportError:
        print("pypdf 패키지가 필요합니다: pip install pypdf")
        sys.exit(1)

    reader = PdfReader(src_path)
    writer = PdfWriter()
    total = len(reader.pages)

    s_idx = max(0, start_page - 1)
    e_idx = min(total, end_page)

    for idx in range(s_idx, e_idx):
        writer.add_page(reader.pages[idx])

    out_file = Path(out_path)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    with open(out_file, "wb") as f:
        writer.write(f)
    print(f"분할 완료: {out_file} ({start_page}~{end_page}쪽, 총 {e_idx - s_idx}쪽)")

if __name__ == "__main__":
    if len(sys.argv) != 5:
        print("사용법: python scripts/split_pdf.py <원본PDF> <출력PDF> <시작쪽> <끝쪽>")
        sys.exit(1)
    split_pdf(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
