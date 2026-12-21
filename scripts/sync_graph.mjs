/**
 * data/units_extracted/*.json 개별 추출본들을 data/units.json으로 병합하고,
 * 동일 conceptId 매칭만으로 1차 REQUIRES 선수 엣지를 자동 생성하는 로컬 스크립트 (AI 호출 0%)
 * 실행: node scripts/sync_graph.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const EXTRACTED_DIR = path.join(DATA_DIR, 'units_extracted');

async function readJsonSafe(filePath, fallback = []) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function main() {
  const existingUnits = await readJsonSafe(path.join(DATA_DIR, 'units.json'), []);
  const existingEdges = await readJsonSafe(path.join(DATA_DIR, 'edges.json'), []);

  let extractedFiles = [];
  try {
    extractedFiles = (await fs.readdir(EXTRACTED_DIR)).filter((f) => f.endsWith('.json'));
  } catch {
    extractedFiles = [];
  }

  const unitMap = new Map(existingUnits.map((u) => [u.id, u]));
  for (const file of extractedFiles) {
    const parsed = await readJsonSafe(path.join(EXTRACTED_DIR, file), null);
    const unitObj = parsed?.unit || parsed;
    if (unitObj?.id) {
      const prev = unitMap.get(unitObj.id);
      unitMap.set(unitObj.id, {
        ...unitObj,
        plannedWeekStart: prev?.plannedWeekStart ?? unitObj.plannedWeekStart,
        plannedWeekEnd: prev?.plannedWeekEnd ?? unitObj.plannedWeekEnd,
      });
    }
  }

  const mergedUnits = Array.from(unitMap.values());
  const edgeMap = new Map(existingEdges.map((e) => [`${e.type}:${e.sourceUnitId}->${e.targetUnitId}`, e]));

  for (const source of mergedUnits) {
    for (const teach of source.teachesConcepts || []) {
      for (const target of mergedUnits) {
        if (source.id === target.id) continue;
        const req = (target.requiresConcepts || []).find(
          (r) => r.conceptId === teach.conceptId && !r.isExplicitlyTaughtHere
        );
        if (!req) continue;

        const key = `REQUIRES:${source.id}->${target.id}`;
        if (!edgeMap.has(key)) {
          edgeMap.set(key, {
            id: `EDGE_AUTO_${edgeMap.size + 1}`,
            type: 'REQUIRES',
            sourceUnitId: source.id,
            targetUnitId: target.id,
            conceptIds: [teach.conceptId],
            strength: req.severity || 'must',
            rationale: `${target.subject} "${target.title}"(${req.evidencePages?.join('~') || '?'}쪽)에서 ${req.visualType || '해당 기능'}을 요구하나 원리는 ${source.subject} "${source.title}"에서 지도함.`,
            origin: 'auto_concept_match',
            reviewStatus: 'approved',
            resolution: { mode: 'unresolved', bridgeMemo: null },
          });
        }
      }
    }
  }

  await fs.writeFile(path.join(DATA_DIR, 'units.json'), JSON.stringify(mergedUnits, null, 2) + '\n', 'utf-8');
  await fs.writeFile(
    path.join(DATA_DIR, 'edges.json'),
    JSON.stringify(Array.from(edgeMap.values()), null, 2) + '\n',
    'utf-8'
  );
  console.log(`동기화 완료: 단원 ${mergedUnits.length}개, 관계 엣지 ${edgeMap.size}개`);
}

main();
