/**
 * 국가교육과정정보센터(NCIC)에서 현행 2022 개정 교육과정 원문 PDF 15종을 다운로드하는 로컬 스크립트.
 * (2026년 12월 기준 국가교육위원회 고시 제2026-1호·제2024-3호 일부개정 최신 반영본 포함)
 * 실행: node scripts/fetch_ncic_curriculum.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../raw_docs/curriculum_2022');
const MANIFEST_PATH = path.join(OUT_DIR, '_manifest.json');

export const CURRICULUM_ITEMS = [
  {
    id: 'CURR_01_GEN',
    bookNo: '별책1',
    subject: '총론',
    title: '초·중등학교 교육과정 총론',
    noticeNo: '국가교육위원회 고시 제2026-1호',
    fileName: '01_[별책1]_초중등학교_교육과정_총론(제2026-1호).pdf',
    seq: '10004178',
    year: '2026',
  },
  {
    id: 'CURR_02_ELEM',
    bookNo: '별책2',
    subject: '초등학교 총괄',
    title: '초등학교 교육과정',
    noticeNo: '국가교육위원회 고시 제2026-1호',
    fileName: '02_[별책2]_초등학교_교육과정(제2026-1호).pdf',
    seq: '10004180',
    year: '2026',
  },
  {
    id: 'CURR_03_GUIDE',
    bookNo: '해설서',
    subject: '총론 해설(초등)',
    title: '2022 개정 교육과정 총론 해설(초등학교)',
    noticeNo: '교육부 해설서',
    fileName: '03_2022_개정_교육과정_총론_해설_초등학교.pdf',
    seq: '10003832',
    year: '2022',
  },
  {
    id: 'CURR_05_KOR',
    bookNo: '별책5',
    subject: '국어',
    title: '국어과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '05_[별책5]_국어과_교육과정.pdf',
    seq: '10004268',
    year: '2022',
  },
  {
    id: 'CURR_06_MOR',
    bookNo: '별책6',
    subject: '도덕',
    title: '도덕과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '06_[별책6]_도덕과_교육과정.pdf',
    seq: '10004262',
    year: '2022',
  },
  {
    id: 'CURR_07_SOC',
    bookNo: '별책7',
    subject: '사회',
    title: '사회과 교육과정',
    noticeNo: '국가교육위원회 고시 제2024-3호',
    fileName: '07_[별책7]_사회과_교육과정(제2024-3호).pdf',
    seq: '10004260',
    year: '2024',
  },
  {
    id: 'CURR_08_MATH',
    bookNo: '별책8',
    subject: '수학',
    title: '수학과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '08_[별책8]_수학과_교육과정.pdf',
    seq: '10003559',
    year: '2022',
  },
  {
    id: 'CURR_09_SCI',
    bookNo: '별책9',
    subject: '과학',
    title: '과학과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '09_[별책9]_과학과_교육과정.pdf',
    seq: '10003551',
    year: '2022',
  },
  {
    id: 'CURR_10_PRAC',
    bookNo: '별책10',
    subject: '실과·정보',
    title: '실과(기술·가정)/정보과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '10_[별책10]_실과_기술가정_정보과_교육과정.pdf',
    seq: '10004244',
    year: '2022',
  },
  {
    id: 'CURR_11_PE',
    bookNo: '별책11',
    subject: '체육',
    title: '체육과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '11_[별책11]_체육과_교육과정.pdf',
    seq: '10003695',
    year: '2022',
  },
  {
    id: 'CURR_12_MUS',
    bookNo: '별책12',
    subject: '음악',
    title: '음악과 교육과정',
    noticeNo: '국가교육위원회 고시 제2024-3호',
    fileName: '12_[별책12]_음악과_교육과정(제2024-3호).pdf',
    seq: '10003999',
    year: '2024',
  },
  {
    id: 'CURR_13_ART',
    bookNo: '별책13',
    subject: '미술',
    title: '미술과 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '13_[별책13]_미술과_교육과정.pdf',
    seq: '10003555',
    year: '2022',
  },
  {
    id: 'CURR_14_ENG',
    bookNo: '별책14',
    subject: '영어',
    title: '영어과 교육과정',
    noticeNo: '국가교육위원회 고시 제2024-3호',
    fileName: '14_[별책14]_영어과_교육과정(제2024-3호).pdf',
    seq: '10004085',
    year: '2024',
  },
  {
    id: 'CURR_15_INT',
    bookNo: '별책15',
    subject: '통합교과(1~2학년)',
    title: '바른 생활·슬기로운 생활·건강한 생활·즐거운 생활 교육과정',
    noticeNo: '국가교육위원회 고시 제2026-1호',
    fileName: '15_[별책15]_바슬건즐_교육과정(제2026-1호).pdf',
    seq: '10004214',
    year: '2026',
  },
  {
    id: 'CURR_40_CRE',
    bookNo: '별책40',
    subject: '창의적 체험활동',
    title: '창의적 체험활동 교육과정',
    noticeNo: '교육부 고시 제2022-33호',
    fileName: '40_[별책40]_창의적_체험활동_교육과정.pdf',
    seq: '10003754',
    year: '2022',
  },
];

async function isValidPdf(filePath) {
  try {
    const stat = await fs.stat(filePath);
    if (stat.size < 100 * 1024) return false;
    const fh = await fs.open(filePath, 'r');
    try {
      const buf = Buffer.alloc(5);
      await fh.read(buf, 0, 5, 0);
      return buf.toString('latin1') === '%PDF-';
    } finally {
      await fh.close();
    }
  } catch {
    return false;
  }
}

async function getSessionCookie() {
  const res = await fetch('https://ncic.re.kr/inv/org/list.do', {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) throw new Error(`NCIC 세션 요청 실패: HTTP ${res.status}`);
  const cookies = res.headers.getSetCookie?.() || [res.headers.get('set-cookie')].filter(Boolean);
  return cookies.map((c) => c.split(';')[0]).join('; ');
}

async function downloadOne(item, cookie) {
  const dest = path.join(OUT_DIR, item.fileName);
  if (await isValidPdf(dest)) {
    const stat = await fs.stat(dest);
    console.log(`[SKIP] ${item.fileName} (${stat.size} bytes)`);
    return { ...item, localPath: `raw_docs/curriculum_2022/${item.fileName}`, sizeBytes: stat.size };
  }

  const url = `https://ncic.re.kr/inv/org/download.do?year=${item.year}&seq=${item.seq}&orgType=ogi4`;
  let lastErr = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: {
          Cookie: cookie,
          Referer: 'https://ncic.re.kr/inv/org/list.do',
          'User-Agent': 'Mozilla/5.0',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100 * 1024 || buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
        throw new Error(`유효하지 않은 PDF 응답 (size=${buf.length}, head=${buf.subarray(0, 32).toString('utf8').replace(/\s+/g, ' ')})`);
      }
      await fs.writeFile(dest, buf);
      console.log(`[OK]   ${item.fileName} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
      return { ...item, localPath: `raw_docs/curriculum_2022/${item.fileName}`, sizeBytes: buf.length };
    } catch (err) {
      lastErr = err;
      console.warn(`[RETRY ${attempt}/3] ${item.fileName}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  throw new Error(`${item.fileName} 다운로드 실패: ${lastErr?.message}`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const cookie = await getSessionCookie();
  const results = [];

  for (const item of CURRICULUM_ITEMS) {
    const res = await downloadOne(item, cookie);
    results.push(res);
    await new Promise((r) => setTimeout(r, 400));
  }

  await fs.writeFile(MANIFEST_PATH, JSON.stringify(results, null, 2) + '\n', 'utf-8');
  console.log(`\n전체 ${results.length}종 다운로드 완료 -> ${OUT_DIR}`);
}

main().catch((err) => {
  console.error('오류:', err.message);
  process.exit(1);
});
