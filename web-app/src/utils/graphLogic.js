import { buildDefaultScheduleForTheme, SEMESTER_SPLIT_WEEK } from './coverageEngine.js';

export const SUBJECTS = ['국어', '수학', '사회', '과학', '도덕', '음악', '미술', '체육', '영어'];
export const TOTAL_WEEKS = 34;

export const SEMESTER_RANGES = {
  ALL: { label: '연간 (34주)', start: 1, end: 34 },
  S1: { label: '1학기 (1~17주)', start: 1, end: 17 },
  S2: { label: '2학기 (18~34주)', start: 18, end: 34 },
};

export const SUBJECT_BADGE_STYLE = {
  국어: 'bg-rose-50 text-rose-700 border-rose-200',
  수학: 'bg-blue-50 text-blue-700 border-blue-200',
  사회: 'bg-amber-50 text-amber-800 border-amber-200',
  과학: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  도덕: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  음악: 'bg-orange-50 text-orange-800 border-orange-200',
  미술: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  체육: 'bg-lime-50 text-lime-700 border-lime-200',
  영어: 'bg-sky-50 text-sky-800 border-sky-200',
};

export const SUBJECT_DOT_COLOR = {
  국어: 'bg-rose-500',
  수학: 'bg-blue-500',
  사회: 'bg-amber-500',
  과학: 'bg-emerald-500',
  도덕: 'bg-cyan-600',
  음악: 'bg-orange-500',
  미술: 'bg-yellow-500',
  체육: 'bg-lime-600',
  영어: 'bg-sky-500',
  SEL: 'bg-teal-500',
};

export function isEdgeInConflict(edge, unitMap) {
  if (edge.type !== 'REQUIRES') return false;
  const mode = edge.resolution?.mode;
  if (mode === 'bridged' || mode === 'ignored') return false;

  const source = unitMap.get(edge.sourceUnitId);
  const target = unitMap.get(edge.targetUnitId);
  if (!source || !target) return false;

  return source.plannedWeekStart > target.plannedWeekStart;
}

export function assignSubLanes(subjectUnits) {
  const sorted = [...subjectUnits].sort(
    (a, b) => a.plannedWeekStart - b.plannedWeekStart || a.plannedWeekEnd - b.plannedWeekEnd
  );
  const laneEnds = [];
  const subLaneByUnitId = {};

  for (const unit of sorted) {
    let assigned = -1;
    for (let i = 0; i < laneEnds.length; i += 1) {
      if (laneEnds[i] < unit.plannedWeekStart) {
        assigned = i;
        laneEnds[i] = unit.plannedWeekEnd;
        break;
      }
    }
    if (assigned === -1) {
      assigned = laneEnds.length;
      laneEnds.push(unit.plannedWeekEnd);
    }
    subLaneByUnitId[unit.id] = assigned;
  }

  return {
    laneCount: Math.max(1, laneEnds.length),
    subLaneByUnitId,
  };
}

export function buildThemeDraft(selectedUnits, standardsMap) {
  if (!Array.isArray(selectedUnits) || !selectedUnits.length) return null;

  const minWeek = Math.min(...selectedUnits.map((u) => u.plannedWeekStart));
  const maxWeek = Math.max(...selectedUnits.map((u) => u.plannedWeekEnd));
  const semester = minWeek <= SEMESTER_SPLIT_WEEK ? 1 : 2;
  const keywordCounts = {};

  for (const u of selectedUnits) {
    for (const kw of u.themeKeywords || []) {
      keywordCounts[kw] = (keywordCounts[kw] || 0) + 1;
    }
  }
  const topKeyword =
    Object.entries(keywordCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '교과 융합 탐구';

  const subjectNames = [...new Set(selectedUnits.map((u) => u.subject))].join('·');
  const stepLines = [...selectedUnits]
    .sort((a, b) => a.plannedWeekStart - b.plannedWeekStart)
    .map((u, idx) => {
      const stdText = (u.standardIds || [])
        .map((id) => standardsMap?.get(id)?.id)
        .filter(Boolean)
        .join(', ');
      return `${idx + 1}단계 [${u.subject}] ${u.title} (${stdText})`;
    })
    .join(' → ');

  const unitIds = selectedUnits.map((u) => u.id);
  const unitMap = new Map(selectedUnits.map((u) => [u.id, u]));
  const integratedSchedule = buildDefaultScheduleForTheme(
    { unitIds, omittedLessonIds: [] },
    unitMap
  );
  const savedHours = Math.max(1, selectedUnits.length - 1);

  return {
    title: `${topKeyword} (${subjectNames} 통합)`,
    drivingQuestion: `${topKeyword}와 관련된 실제 문제를 여러 교과의 관점과 도구로 탐구하여 해결 방안을 제안할 수 있을까?`,
    semester,
    plannedWeekStart: minWeek,
    plannedWeekEnd: Math.min(TOTAL_WEEKS, Math.max(minWeek + 2, maxWeek)),
    unitIds,
    savedHours,
    sequenceMemo: `${stepLines} | 중복 도입·조사·발표 활동을 통합해 ${savedHours}차시 절감`,
    color: '#0D9488',
    integratedSchedule,
    omittedLessonIds: [],
    driveFolderId: null,
    driveFolderUrl: null,
    sourceRecommendationId: null,
  };
}

export function buildAntigravityThemePrompt(selectedUnits, standardsMap) {
  const unitLines = selectedUnits
    .map((u) => {
      const stds = u.standardIds
        .map((id) => {
          const s = standardsMap.get(id);
          return s ? `${s.id} ${s.text}` : id;
        })
        .join(' / ');
      return `- ${u.id} (${u.subject} ${u.semester}학기 ${u.unitNumber}단원 "${u.title}", ${u.plannedWeekStart}~${u.plannedWeekEnd}주, ${u.totalHours}차시): ${stds}`;
    })
    .join('\n');

  return [
    '아래 선택된 교과 단원들을 묶어 주제 중심 통합 수업 블록을 설계하고 `data/themes.json` 배열에 새 항목으로 추가해 줘.',
    '',
    '[대상 단원 및 성취기준]',
    unitLines,
    '',
    '[설계 요구사항]',
    '1. 모든 단원의 성취기준과 핵심 아이디어를 관통하는 구체적인 프로젝트 주제명(`title`)과 핵심 탐구 질문(`drivingQuestion`)을 작성할 것.',
    '2. 선수 기능이 먼저 지도되도록 주차 및 차시 흐름(`sequenceMemo`)을 배열하고, 중복 조사·발표 통합으로 절감 가능한 시수(`savedHours`)를 산출할 것.',
    '3. 기존 `data/themes.json` 스키마(`id`, `title`, `drivingQuestion`, `plannedWeekStart`, `plannedWeekEnd`, `unitIds`, `savedHours`, `sequenceMemo`, `color`)를 정확히 지킬 것.',
  ].join('\n');
}
