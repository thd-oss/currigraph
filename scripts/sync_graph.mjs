/**
 * data/units_extracted/*.json 개별 추출본들을 단일 진실 공급원으로 삼아 data/units.json을 전면 재구축하고,
 * 동일 SKILL conceptId 매칭(teaches -> requires, isExplicitlyTaughtHere=false)으로
 * 1차 REQUIRES 선수 엣지를 자동 병합 생성하는 로컬 스크립트 (AI 호출 0%)
 *
 * - 기존 edges.json의 교사 resolution 상태 및 승인된 THEMATIC 엣지는 보존한다.
 * - 실행: node scripts/sync_graph.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const EXTRACTED_DIR = path.join(DATA_DIR, 'units_extracted');

const SUBJECT_ORDER = ['국어', '수학', '사회', '과학', '도덕', '음악', '미술', '체육', '영어'];

async function readJsonSafe(filePath, fallback = []) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function compareUnitNumber(a, b) {
  const pa = String(a).split(/[-_.]/).map((x) => (Number.isNaN(Number(x)) ? x : Number(x)));
  const pb = String(b).split(/[-_.]/).map((x) => (Number.isNaN(Number(x)) ? x : Number(x)));
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va === vb) continue;
    if (typeof va === 'number' && typeof vb === 'number') return va - vb;
    return String(va).localeCompare(String(vb), 'ko');
  }
  return 0;
}

function unitSort(a, b) {
  const sa = SUBJECT_ORDER.indexOf(a.subject);
  const sb = SUBJECT_ORDER.indexOf(b.subject);
  if (sa !== sb) return (sa === -1 ? 99 : sa) - (sb === -1 ? 99 : sb);
  if (a.semester !== b.semester) return a.semester - b.semester;
  if (a.defaultWeekStart !== b.defaultWeekStart) return a.defaultWeekStart - b.defaultWeekStart;
  return compareUnitNumber(a.unitNumber, b.unitNumber);
}

function strengthRank(s) {
  if (s === 'critical' || s === 'must') return 2;
  if (s === 'helpful') return 1;
  return 0;
}

function normalizeStrength(s) {
  return s === 'critical' || s === 'must' ? 'must' : 'helpful';
}

async function main() {
  const concepts = await readJsonSafe(path.join(DATA_DIR, 'concepts.json'), []);
  const conceptMap = new Map(concepts.map((c) => [c.id, c]));
  const existingUnits = await readJsonSafe(path.join(DATA_DIR, 'units.json'), []);
  const prevUnitMap = new Map(existingUnits.map((u) => [u.id, u]));
  const existingEdges = await readJsonSafe(path.join(DATA_DIR, 'edges.json'), []);

  const extractedFiles = (await fs.readdir(EXTRACTED_DIR))
    .filter((f) => f.endsWith('.json'))
    .sort();

  if (!extractedFiles.length) {
    console.error('[ERROR] data/units_extracted/*.json 파일이 없습니다.');
    process.exit(1);
  }

  const mergedUnits = [];
  for (const file of extractedFiles) {
    const parsed = await readJsonSafe(path.join(EXTRACTED_DIR, file), null);
    const unitObj = parsed?.unit || parsed;
    if (!unitObj?.id) continue;
    // 동일 ID가 이전 실데이터에 존재하면 교사가 이동한 plannedWeek 보존, 신규면 defaultWeek 사용
    const prev = prevUnitMap.get(unitObj.id);
    const keepPlanned =
      prev &&
      prev.subject === unitObj.subject &&
      prev.title === unitObj.title &&
      prev.plannedWeekStart !== prev.defaultWeekStart;
    mergedUnits.push({
      ...unitObj,
      plannedWeekStart: keepPlanned ? prev.plannedWeekStart : unitObj.defaultWeekStart,
      plannedWeekEnd: keepPlanned ? prev.plannedWeekEnd : unitObj.defaultWeekEnd,
    });
  }

  mergedUnits.sort(unitSort);
  const validUnitIds = new Set(mergedUnits.map((u) => u.id));

  // 기존 교사 resolution 및 유효 THEMATIC 엣지 보존 맵
  const prevReqByKey = new Map();
  const preservedThematic = [];
  for (const e of existingEdges) {
    if (!validUnitIds.has(e.sourceUnitId) || !validUnitIds.has(e.targetUnitId)) continue;
    if (e.type === 'REQUIRES') {
      prevReqByKey.set(`${e.sourceUnitId}->${e.targetUnitId}`, e);
    } else if (e.type === 'THEMATIC') {
      preservedThematic.push(e);
    }
  }

  // 동일 SKILL 개념별 최초·핵심 지도 단원(source) -> 요구 단원(target) 후보 수집
  const teachingsBySkill = new Map();
  for (const u of mergedUnits) {
    for (const t of u.teachesConcepts || []) {
      const c = conceptMap.get(t.conceptId);
      if (!c || c.type !== 'SKILL') continue;
      if (!teachingsBySkill.has(t.conceptId)) teachingsBySkill.set(t.conceptId, []);
      teachingsBySkill.get(t.conceptId).push({ unit: u, teach: t });
    }
  }

  // target의 requiresConcepts마다 가장 앞선/핵심 직접 지도 단원(동일 교과 내 후속 단원 제외) 선택
  const reqPairs = new Map();
  for (const target of mergedUnits) {
    for (const req of target.requiresConcepts || []) {
      if (req.isExplicitlyTaughtHere) continue;
      const concept = conceptMap.get(req.conceptId);
      if (!concept || concept.type !== 'SKILL') continue;

      const teachers = (teachingsBySkill.get(req.conceptId) || []).filter(
        (x) => x.unit.id !== target.id
      );
      if (!teachers.length) continue;

      // 타 교과 교차 위계 점검을 우선하고, primaryTeachSubject 일치 -> core 깊이 -> 가장 빠른 주차 순 선택
      const preferred = teachers.sort((a, b) => {
        const aPrimary = a.unit.subject === concept.primaryTeachSubject ? 0 : 1;
        const bPrimary = b.unit.subject === concept.primaryTeachSubject ? 0 : 1;
        if (aPrimary !== bPrimary) return aPrimary - bPrimary;
        const aCore = a.teach.depth === 'core' ? 0 : 1;
        const bCore = b.teach.depth === 'core' ? 0 : 1;
        if (aCore !== bCore) return aCore - bCore;
        return a.unit.defaultWeekStart - b.unit.defaultWeekStart;
      });
      const source = preferred[0].unit;

      // 동일 교과 내 자연스러운 순행 선수는 noise 방지를 위해 critical인 경우만 포함
      if (source.subject === target.subject && req.severity !== 'critical' && req.severity !== 'must') {
        continue;
      }

      const key = `${source.id}->${target.id}`;
      if (!reqPairs.has(key)) {
        reqPairs.set(key, {
          source,
          target,
          conceptIds: [],
          strength: 'helpful',
          evidences: [],
        });
      }
      const pair = reqPairs.get(key);
      if (!pair.conceptIds.includes(req.conceptId)) pair.conceptIds.push(req.conceptId);
      if (strengthRank(req.severity) > strengthRank(pair.strength)) {
        pair.strength = normalizeStrength(req.severity);
      }
      const pagesLabel = (req.evidencePages || []).length ? `${req.evidencePages.join('·')}쪽` : '';
      const cname = concept.canonicalName;
      pair.evidences.push(
        `${cname}(${pagesLabel}${req.visualType ? `, ${req.visualType}` : ''})`
      );
    }
  }

  let reqIdx = 1;
  const requiresEdges = [];
  for (const [key, pair] of reqPairs.entries()) {
    const prev = prevReqByKey.get(key);
    const id = prev?.id || `EDGE_REQ_${String(reqIdx).padStart(3, '0')}`;
    reqIdx += 1;
    const { source, target } = pair;
    const gap = source.defaultWeekStart - target.defaultWeekStart;
    const timingNote =
      gap > 0
        ? `(${target.defaultWeekStart}주차 vs 지도 ${source.defaultWeekStart}주차, ${gap}주 역전)`
        : `(${source.defaultWeekStart}주차 → ${target.defaultWeekStart}주차 순행)`;

    requiresEdges.push({
      id,
      type: 'REQUIRES',
      sourceUnitId: source.id,
      targetUnitId: target.id,
      conceptIds: pair.conceptIds,
      strength: pair.strength,
      rationale: `${target.subject} "${target.title}"에서 ${pair.evidences.join(' · ')} 활동을 요구하나, 원리는 ${source.subject} "${source.title}"에서 직접 지도함 ${timingNote}.`,
      origin: 'auto_concept_match',
      reviewStatus: 'approved',
      resolution: prev?.resolution || { mode: 'unresolved', bridgeMemo: null },
    });
  }

  const allEdges = [...requiresEdges, ...preservedThematic];
  await fs.writeFile(path.join(DATA_DIR, 'units.json'), JSON.stringify(mergedUnits, null, 2) + '\n', 'utf-8');
  await fs.writeFile(path.join(DATA_DIR, 'edges.json'), JSON.stringify(allEdges, null, 2) + '\n', 'utf-8');

  const conflicts = requiresEdges.filter((e) => {
    const s = mergedUnits.find((u) => u.id === e.sourceUnitId);
    const t = mergedUnits.find((u) => u.id === e.targetUnitId);
    return s && t && s.plannedWeekStart > t.plannedWeekStart;
  });
  console.log(`동기화 완료: 단원 ${mergedUnits.length}개, REQUIRES ${requiresEdges.length}개 (위계 역전 ${conflicts.length}건), THEMATIC ${preservedThematic.length}개`);
}

main();
