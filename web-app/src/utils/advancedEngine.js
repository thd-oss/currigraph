import { TOTAL_WEEKS } from './graphLogic.js';
import { SEMESTER_SPLIT_WEEK } from './coverageEngine.js';

export const CUSTOM_ACTIVITY_KINDS = [
  { id: 'INTRO', label: '도입', className: 'bg-sky-50 text-sky-800 border-sky-200' },
  { id: 'INQUIRY', label: '탐구', className: 'bg-teal-50 text-teal-800 border-teal-200' },
  { id: 'PRESENTATION', label: '발표', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

const MODULE_PALETTE = [
  '#0D9488', '#2563EB', '#059669', '#D97706',
  '#0284C7', '#0F766E', '#0369A1', '#B45309',
];

function uniqueStrings(list) {
  return [...new Set((Array.isArray(list) ? list : []).filter(Boolean))];
}

export function buildAtomMap(atoms = []) {
  return new Map(atoms.map((atom) => [atom.id, atom]));
}

export function computeModuleStats(mod, atomMap) {
  const atoms = (mod?.atomIds || []).map((id) => atomMap.get(id)).filter(Boolean);
  const coreHours = atoms.reduce((sum, a) => sum + (Number(a.coreHours) || 0), 0);
  const customHours = (mod?.customActivities || []).reduce(
    (sum, act) => sum + (Number(act.hours) || 0),
    0
  );
  const subjects = uniqueStrings(atoms.map((a) => a.subject));
  const standardIds = uniqueStrings(atoms.flatMap((a) => a.standardIds || []));

  const pageMapBySubject = {};
  for (const atom of atoms) {
    if (!pageMapBySubject[atom.subject]) pageMapBySubject[atom.subject] = [];
    pageMapBySubject[atom.subject].push({
      atomId: atom.id,
      title: atom.title,
      textbookScope: atom.textbookScope || '',
      coreHours: Number(atom.coreHours) || 0,
      standardIds: atom.standardIds || [],
      knowledgeScope: atom.knowledgeScope || '',
      skillScope: atom.skillScope || '',
    });
  }

  return {
    atomCount: atoms.length,
    coreHours,
    customHours,
    totalHours: coreHours + customHours,
    subjects,
    standardIds,
    pageMapBySubject,
  };
}

export function computeAdvancedAudit({ atoms = [], modules = [], standards = [] }) {
  const atomMap = buildAtomMap(atoms);
  const assignmentByAtomId = new Map();
  let totalPlannedHours = 0;

  for (const mod of modules) {
    const stats = computeModuleStats(mod, atomMap);
    totalPlannedHours += stats.totalHours;
    for (const atomId of mod.atomIds || []) {
      if (!assignmentByAtomId.has(atomId)) {
        assignmentByAtomId.set(atomId, mod);
      }
    }
  }

  let assignedAtoms = 0;
  let totalCoreHours = 0;
  const g3StdIdSet = new Set();
  const coveredStdIdSet = new Set();
  const stdAtomIdsMap = new Map();
  const stdCoveredCountMap = new Map();

  const atomRows = atoms.map((atom) => {
    const mod = assignmentByAtomId.get(atom.id) || null;
    const isAssigned = Boolean(mod);
    if (isAssigned) assignedAtoms += 1;
    totalCoreHours += Number(atom.coreHours) || 0;

    for (const stdId of atom.standardIds || []) {
      g3StdIdSet.add(stdId);
      if (!stdAtomIdsMap.has(stdId)) stdAtomIdsMap.set(stdId, []);
      stdAtomIdsMap.get(stdId).push(atom.id);
      if (isAssigned) {
        coveredStdIdSet.add(stdId);
        stdCoveredCountMap.set(stdId, (stdCoveredCountMap.get(stdId) || 0) + 1);
      }
    }

    return {
      ...atom,
      assignedModuleId: mod ? mod.id : null,
      assignedModuleTitle: mod ? mod.title : null,
      assignedWeekStart: mod ? Number(mod.plannedWeekStart) || 1 : null,
      assignedWeekEnd: mod ? Number(mod.plannedWeekEnd) || 1 : null,
      status: isAssigned ? '배당' : '미배당',
    };
  });

  const conflicts = [];
  for (const atom of atoms) {
    const targetMod = assignmentByAtomId.get(atom.id);
    if (!targetMod) continue;
    const targetWeek = Number(targetMod.plannedWeekStart) || 1;

    for (const prereqId of atom.prerequisiteAtomIds || []) {
      const prereqAtom = atomMap.get(prereqId);
      if (!prereqAtom) continue;
      const prereqMod = assignmentByAtomId.get(prereqId);

      if (!prereqMod) {
        conflicts.push({
          id: `${prereqId}__${atom.id}`,
          type: 'MISSING_PREREQ',
          prereqAtomId: prereqId,
          prereqTitle: prereqAtom.title,
          prereqModuleId: null,
          prereqModuleTitle: '미배당',
          prereqWeek: null,
          targetAtomId: atom.id,
          targetTitle: atom.title,
          targetModuleId: targetMod.id,
          targetModuleTitle: targetMod.title,
          targetWeek,
          reason: `선수 내용(${prereqAtom.title})이 미배당 상태입니다.`,
        });
      } else {
        const prereqWeek = Number(prereqMod.plannedWeekStart) || 1;
        if (prereqWeek > targetWeek) {
          conflicts.push({
            id: `${prereqId}__${atom.id}`,
            type: 'WEEK_INVERSION',
            prereqAtomId: prereqId,
            prereqTitle: prereqAtom.title,
            prereqModuleId: prereqMod.id,
            prereqModuleTitle: prereqMod.title,
            prereqWeek,
            targetAtomId: atom.id,
            targetTitle: atom.title,
            targetModuleId: targetMod.id,
            targetModuleTitle: targetMod.title,
            targetWeek,
            reason: `선수(${prereqWeek}주)가 후행(${targetWeek}주)보다 늦은 주차에 배치됨`,
          });
        }
      }
    }
  }

  const g3StandardRows = [];
  const referenceStandardRows = [];

  for (const std of standards) {
    if (g3StdIdSet.has(std.id)) {
      const linkedAtomIds = uniqueStrings(stdAtomIdsMap.get(std.id) || []);
      const coveredCount = stdCoveredCountMap.get(std.id) || 0;
      const isCovered = coveredStdIdSet.has(std.id);
      g3StandardRows.push({
        ...std,
        linkedAtomIds,
        linkedAtomCount: linkedAtomIds.length,
        coveredAtomCount: coveredCount,
        status: isCovered
          ? coveredCount < linkedAtomIds.length ? '부분누락' : '달성'
          : '누락',
      });
    } else {
      referenceStandardRows.push({
        ...std,
        linkedAtomIds: [],
        linkedAtomCount: 0,
        coveredAtomCount: 0,
        status: '참고',
      });
    }
  }

  const g3CoveredStandards = g3StandardRows.filter((r) => r.status !== '누락').length;

  return {
    summary: {
      totalAtoms: atoms.length,
      assignedAtoms,
      unassignedAtoms: atoms.length - assignedAtoms,
      totalCoreHours,
      totalPlannedHours,
      g3TotalStandards: g3StandardRows.length,
      g3CoveredStandards,
      g3OmittedStandards: g3StandardRows.length - g3CoveredStandards,
      refTotalStandards: referenceStandardRows.length,
      conflictCount: conflicts.length,
      moduleCount: modules.length,
    },
    atomRows,
    conflicts,
    g3StandardRows,
    referenceStandardRows,
  };
}

export function assignAtomToModule(modules = [], atomId, targetModuleId) {
  if (!atomId || !targetModuleId) return modules;
  return modules.map((mod) => {
    const filtered = (mod.atomIds || []).filter((id) => id !== atomId);
    if (mod.id === targetModuleId) {
      return { ...mod, atomIds: [...filtered, atomId] };
    }
    return filtered.length === (mod.atomIds || []).length ? mod : { ...mod, atomIds: filtered };
  });
}

export function unassignAtom(modules = [], atomId) {
  if (!atomId) return modules;
  return modules.map((mod) => {
    const nextIds = (mod.atomIds || []).filter((id) => id !== atomId);
    return nextIds.length === (mod.atomIds || []).length ? mod : { ...mod, atomIds: nextIds };
  });
}

export function moveAtomInModule(modules = [], moduleId, atomId, direction) {
  if (!moduleId || !atomId || (direction !== -1 && direction !== 1)) return modules;
  return modules.map((mod) => {
    if (mod.id !== moduleId) return mod;
    const ids = [...(mod.atomIds || [])];
    const idx = ids.indexOf(atomId);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return mod;
    [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
    return { ...mod, atomIds: ids };
  });
}

export function createEmptyModule(semester = 1, existingModules = []) {
  const sem = Number(semester) === 2 ? 2 : 1;
  const semStart = sem === 1 ? 1 : SEMESTER_SPLIT_WEEK + 1;
  const semEnd = sem === 1 ? SEMESTER_SPLIT_WEEK : TOTAL_WEEKS;
  const sameSem = existingModules.filter((m) => Number(m.semester) === sem);
  const lastEnd = sameSem.length
    ? Math.max(...sameSem.map((m) => Number(m.plannedWeekEnd) || semStart))
    : semStart - 1;
  const start = Math.min(semEnd, Math.max(semStart, lastEnd + 1));
  const end = Math.min(semEnd, start + 3);
  const seq = existingModules.length + 1;

  return {
    id: `ADV_${Date.now()}_${seq}`,
    semester: sem,
    plannedWeekStart: start,
    plannedWeekEnd: end,
    title: `새 주제 ${seq}`,
    drivingQuestion: '',
    atomIds: [],
    customActivities: [],
    color: MODULE_PALETTE[(seq - 1) % MODULE_PALETTE.length],
    driveFolderId: null,
    driveFolderUrl: null,
    memo: '',
  };
}

export function cloneTemplateModules(templates = []) {
  return (Array.isArray(templates) ? templates : []).map((tpl) => ({
    ...tpl,
    atomIds: [...(tpl.atomIds || [])],
    customActivities: (tpl.customActivities || []).map((act) => ({ ...act })),
    ...(Array.isArray(tpl.deliverables) ? { deliverables: [...tpl.deliverables] } : {}),
    ...(Array.isArray(tpl.dailyRoutines)
      ? { dailyRoutines: tpl.dailyRoutines.map((r) => ({ ...r })) }
      : {}),
    ...(Array.isArray(tpl.assessmentRubric)
      ? {
          assessmentRubric: tpl.assessmentRubric.map((item) => ({
            ...item,
            standardIds: [...(item.standardIds || [])],
          })),
        }
      : {}),
    ...(Array.isArray(tpl.weeklyFlow)
      ? {
          weeklyFlow: tpl.weeklyFlow.map((wk) => ({
            ...wk,
            steps: (wk.steps || []).map((st) => ({ ...st })),
          })),
        }
      : {}),
    ...(Array.isArray(tpl.completedStepIds)
      ? { completedStepIds: [...tpl.completedStepIds] }
      : {}),
    driveFolderId: tpl.driveFolderId || null,
    driveFolderUrl: tpl.driveFolderUrl || null,
  }));
}
