import { SUBJECTS } from './graphLogic.js';

function toArray(val) {
  if (Array.isArray(val)) return val.map((v) => String(v || '').trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) {
    return val.split(/\s*\/\s*|\n+/).map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

function normalizeElements(elements) {
  const el = elements && typeof elements === 'object' ? elements : {};
  return {
    knowledge: toArray(el.knowledge),
    process: toArray(el.process),
    value: toArray(el.value || el.values),
  };
}

function csvCell(val) {
  const str = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function formatSemesters(semesters = []) {
  if (!semesters.length) return '';
  return semesters.map((s) => `${s}학기`).join('·');
}

export function buildTextbookCurriculum({ standards = [], units = [], atoms = [] }) {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const stdMap = new Map(standards.map((s) => [s.id, s]));

  const atomsByStdId = new Map();
  const unitsByStdId = new Map();

  for (const unit of units) {
    for (const sid of unit.standardIds || []) {
      if (!unitsByStdId.has(sid)) unitsByStdId.set(sid, []);
      unitsByStdId.get(sid).push({
        id: unit.id,
        semester: Number(unit.semester) || 1,
        unitNumber: unit.unitNumber,
        title: unit.title,
        totalHours: Number(unit.totalHours) || 0,
      });
    }
  }

  for (const atom of atoms) {
    for (const sid of atom.standardIds || []) {
      if (!atomsByStdId.has(sid)) atomsByStdId.set(sid, []);
      atomsByStdId.get(sid).push({
        id: atom.id,
        title: atom.title,
        knowledgeScope: atom.knowledgeScope || '',
        skillScope: atom.skillScope || '',
        textbookScope: atom.textbookScope || '',
        coreHours: Number(atom.coreHours) || 0,
        recommendedSemester: Number(atom.recommendedSemester) || 1,
        sourceUnitId: atom.sourceUnitId || '',
        sourceUnitTitle: atom.sourceUnitTitle || '',
      });
    }
  }

  const textbookStdIds = new Set([...unitsByStdId.keys(), ...atomsByStdId.keys()]);
  const subjectOrder = new Map(SUBJECTS.map((s, idx) => [s, idx]));

  const textbookStandards = standards
    .filter((std) => textbookStdIds.has(std.id))
    .map((std) => {
      const linkedUnits = unitsByStdId.get(std.id) || [];
      const linkedAtoms = atomsByStdId.get(std.id) || [];
      const semesters = [
        ...new Set([
          ...linkedUnits.map((u) => u.semester),
          ...linkedAtoms.map((a) => a.recommendedSemester),
        ]),
      ].sort((a, b) => a - b);

      return {
        id: std.id,
        subject: std.subject,
        domain: std.domain || '',
        text: std.text || '',
        coreIdea: std.coreIdea || '',
        elements: normalizeElements(std.elements),
        driveUrl: std.driveUrl || '',
        semesters,
        linkedUnits,
        linkedAtoms,
        totalCoreHours: linkedAtoms.reduce((sum, a) => sum + a.coreHours, 0),
      };
    })
    .sort((a, b) => {
      const sa = subjectOrder.get(a.subject) ?? 99;
      const sb = subjectOrder.get(b.subject) ?? 99;
      if (sa !== sb) return sa - sb;
      return String(a.id).localeCompare(String(b.id), 'ko');
    });

  const teachingContents = atoms
    .map((atom) => {
      const unit = unitMap.get(atom.sourceUnitId);
      const standardTexts = (atom.standardIds || [])
        .map((sid) => {
          const s = stdMap.get(sid);
          return s ? { id: s.id, text: s.text, driveUrl: s.driveUrl || '' } : { id: sid, text: '', driveUrl: '' };
        });
      return {
        ...atom,
        semester: Number(atom.recommendedSemester || unit?.semester) || 1,
        standardTexts,
      };
    })
    .sort((a, b) => {
      const sa = subjectOrder.get(a.subject) ?? 99;
      const sb = subjectOrder.get(b.subject) ?? 99;
      if (sa !== sb) return sa - sb;
      if (a.semester !== b.semester) return a.semester - b.semester;
      return String(a.id).localeCompare(String(b.id), 'ko');
    });

  const subjectSummary = SUBJECTS.map((subject) => {
    const stdCount = textbookStandards.filter((s) => s.subject === subject).length;
    const subAtoms = teachingContents.filter((a) => a.subject === subject);
    const unitCount = units.filter((u) => u.subject === subject).length;
    return {
      subject,
      standardCount: stdCount,
      contentCount: subAtoms.length,
      coreHours: subAtoms.reduce((sum, a) => sum + (Number(a.coreHours) || 0), 0),
      unitCount,
    };
  }).filter((row) => row.standardCount > 0 || row.contentCount > 0 || row.unitCount > 0);

  return {
    textbookStandards,
    teachingContents,
    subjectSummary,
    totals: {
      standardCount: textbookStandards.length,
      contentCount: teachingContents.length,
      unitCount: units.length,
      coreHours: teachingContents.reduce((sum, a) => sum + (Number(a.coreHours) || 0), 0),
      excludedGradeBandCount: Math.max(0, standards.length - textbookStandards.length),
    },
  };
}

export function buildCurriculumCsv(viewMode, items = []) {
  if (viewMode === 'CONTENTS') {
    const header = ['교과', '영역', '학기', '교수내용명', '핵심지식범위', '핵심기능범위', '교과서범위', '순수시수', '성취기준코드', '원단원'];
    const rows = items.map((a) => [
      a.subject,
      a.domain,
      `${a.semester}학기`,
      a.title,
      a.knowledgeScope,
      a.skillScope,
      a.textbookScope,
      a.coreHours,
      (a.standardIds || []).join(' '),
      a.sourceUnitTitle,
    ]);
    return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  }

  const header = ['교과', '영역', '학기', '성취기준코드', '성취기준', '교수학습내용', '교과서범위', '순수시수', '핵심아이디어'];
  const rows = items.map((s) => [
    s.subject,
    s.domain,
    formatSemesters(s.semesters),
    s.id,
    s.text,
    (s.linkedAtoms || []).map((a) => a.title).join(' / '),
    (s.linkedAtoms || []).map((a) => a.textbookScope).filter(Boolean).join(' / '),
    s.totalCoreHours,
    s.coreIdea,
  ]);
  return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}
