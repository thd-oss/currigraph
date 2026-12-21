export const SEMESTER_SPLIT_WEEK = 17;
export const TOTAL_SCHOOL_WEEKS = 34;

const LESSON_PAD_WIDTH = 2;
const DEFAULT_LESSON_HOURS = 1;
const DEFAULT_CUSTOM_HOURS = 1;
const MIN_MERGE_COUNT = 2;
const MAX_SUGGESTIONS = 3;
const ESTIMATED_SAVING_RATIO = 0.15;
const HOURS_ROUND_FACTOR = 10;
const MIN_SUGGESTION_SPAN_WEEKS = 2;

const VALID_SLOT_TYPES = new Set(['SINGLE', 'MERGED', 'CUSTOM']);
const VALID_SLOT_KINDS = new Set(['TEXTBOOK', 'INTEGRATED', 'INTRO', 'BRIDGE', 'PRESENTATION']);

const SUGGESTION_COLORS = ['#0D9488', '#2563EB', '#0369A1', '#059669', '#D97706'];

const CUSTOM_KIND_DEFAULT_TITLES = {
  INTRO: '도입 활동',
  BRIDGE: '연계·브릿지 활동',
  PRESENTATION: '통합 발표·나눔',
  INTEGRATED: '통합 활동',
  TEXTBOOK: '보충 활동',
};

const STOP_KEYWORDS = new Set(['탐구', '활동', '이해', '학습', '표현', '정리', '연습']);

const SCORE_WEIGHTS = {
  REQUIRES_CONFLICT: 100,
  REQUIRES_LINK: 60,
  THEMATIC_LINK: 45,
  SHARED_CONCEPT: 18,
  SHARED_KEYWORD: 14,
  CROSS_SUBJECT_BONUS: 12,
  SAME_SEMESTER_BONUS: 16,
  EXISTING_THEME_PENALTY: -80,
};

function roundHours(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * HOURS_ROUND_FACTOR) / HOURS_ROUND_FACTOR;
}

function toNonNegativeHours(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return roundHours(num);
}

function toPositiveHours(value, fallback = DEFAULT_LESSON_HOURS) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return roundHours(num);
}

function toUnitMap(unitMapOrList) {
  if (unitMapOrList instanceof Map) return unitMapOrList;
  const map = new Map();
  if (Array.isArray(unitMapOrList)) {
    for (const unit of unitMapOrList) {
      if (unit?.id) map.set(unit.id, unit);
    }
    return map;
  }
  if (unitMapOrList && typeof unitMapOrList === 'object') {
    for (const [key, value] of Object.entries(unitMapOrList)) {
      if (value) map.set(key, value);
    }
  }
  return map;
}

function toLessonMap(lessonMapOrUnits) {
  if (lessonMapOrUnits instanceof Map) return lessonMapOrUnits;
  const map = new Map();
  if (Array.isArray(lessonMapOrUnits)) {
    const looksLikeUnits = lessonMapOrUnits.some((item) => Array.isArray(item?.lessons));
    const lessons = looksLikeUnits ? getAllLessonsFromUnits(lessonMapOrUnits) : lessonMapOrUnits;
    for (const lesson of lessons) {
      if (lesson?.lessonId) map.set(lesson.lessonId, lesson);
    }
    return map;
  }
  if (lessonMapOrUnits && typeof lessonMapOrUnits === 'object') {
    for (const [key, value] of Object.entries(lessonMapOrUnits)) {
      if (value) map.set(key, value);
    }
  }
  return map;
}

function cloneSlot(slot) {
  return {
    slotId: String(slot.slotId),
    type: slot.type,
    kind: slot.kind,
    title: String(slot.title ?? ''),
    hours: toNonNegativeHours(slot.hours, DEFAULT_LESSON_HOURS),
    sourceLessonIds: Array.isArray(slot.sourceLessonIds)
      ? [...new Set(slot.sourceLessonIds.filter(Boolean).map(String))]
      : [],
    note: slot.note == null ? '' : String(slot.note),
  };
}

function createUniqueSlotId(schedule, prefix) {
  const existing = new Set((Array.isArray(schedule) ? schedule : []).map((s) => s?.slotId));
  let seq = 1;
  while (existing.has(`${prefix}_${String(seq).padStart(LESSON_PAD_WIDTH, '0')}`)) {
    seq += 1;
  }
  return `${prefix}_${String(seq).padStart(LESSON_PAD_WIDTH, '0')}`;
}

function makeSingleSlot(lesson, lessonId, slotIdPrefix = '') {
  const safeId = lesson?.lessonId || lessonId || 'UNKNOWN';
  return {
    slotId: slotIdPrefix ? `${slotIdPrefix}_${safeId}` : safeId,
    type: 'SINGLE',
    kind: 'TEXTBOOK',
    title: lesson?.title || safeId,
    hours: toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS),
    sourceLessonIds: [safeId],
    note: '',
  };
}

function getUnitOriginalHours(unit) {
  if (!unit) return 0;
  if (Array.isArray(unit.lessons) && unit.lessons.length > 0) {
    return roundHours(
      unit.lessons.reduce((sum, lesson) => sum + toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS), 0)
    );
  }
  return toNonNegativeHours(unit.totalHours, 0);
}

function isConflictEdge(edge, unitMap) {
  if (!edge || edge.type !== 'REQUIRES') return false;
  const mode = edge.resolution?.mode;
  if (mode === 'bridged' || mode === 'ignored') return false;
  const source = unitMap.get(edge.sourceUnitId);
  const target = unitMap.get(edge.targetUnitId);
  if (!source || !target) return false;
  if (source.plannedWeekStart == null || target.plannedWeekStart == null) return false;
  return source.plannedWeekStart > target.plannedWeekStart;
}

export function getLessonId(unitId, index) {
  if (!unitId) return '';
  const safeIndex = Math.max(0, Number.isFinite(Number(index)) ? Math.floor(Number(index)) : 0);
  return `${unitId}_L${String(safeIndex + 1).padStart(LESSON_PAD_WIDTH, '0')}`;
}

export function getAllLessonsFromUnits(units) {
  if (!Array.isArray(units)) return [];
  const rows = [];
  for (const unit of units) {
    if (!unit?.id) continue;
    const lessons = Array.isArray(unit.lessons) ? unit.lessons : [];
    const semester =
      unit.semester ??
      (unit.plannedWeekStart != null && unit.plannedWeekStart > SEMESTER_SPLIT_WEEK ? 2 : 1);

    lessons.forEach((lesson, idx) => {
      rows.push({
        lessonId: getLessonId(unit.id, idx),
        unitId: unit.id,
        subject: unit.subject ?? '',
        semester,
        unitNumber: unit.unitNumber ?? 0,
        unitTitle: unit.title ?? '',
        lessonNo: lesson?.lessonNo != null ? String(lesson.lessonNo) : String(idx + 1),
        title: lesson?.title ?? '',
        hours: toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS),
        pages: Array.isArray(lesson?.pages) ? [...lesson.pages] : null,
      });
    });
  }
  return rows;
}

export function buildLessonMap(units) {
  return toLessonMap(units);
}

export function buildDefaultScheduleForTheme(theme, unitMapOrList) {
  if (!theme || typeof theme !== 'object') return [];
  const unitMap = toUnitMap(unitMapOrList);

  const unitLessonMap = new Map();
  for (const unitId of theme.unitIds || []) {
    const unit = unitMap.get(unitId);
    if (!unit || !Array.isArray(unit.lessons)) continue;
    unit.lessons.forEach((lesson, idx) => {
      const lessonId = getLessonId(unit.id, idx);
      unitLessonMap.set(lessonId, {
        lessonId,
        unitId: unit.id,
        subject: unit.subject ?? '',
        title: lesson?.title ?? '',
        hours: toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS),
      });
    });
  }

  if (Array.isArray(theme.integratedSchedule) && theme.integratedSchedule.length > 0) {
    const usedIds = new Set();
    return theme.integratedSchedule.map((raw, idx) => {
      const sourceLessonIds = Array.isArray(raw?.sourceLessonIds)
        ? [...new Set(raw.sourceLessonIds.filter(Boolean).map(String))]
        : [];
      const inferredType =
        sourceLessonIds.length > 1 ? 'MERGED' : sourceLessonIds.length === 0 ? 'CUSTOM' : 'SINGLE';
      const type = VALID_SLOT_TYPES.has(raw?.type) ? raw.type : inferredType;
      const inferredKind =
        type === 'MERGED' ? 'INTEGRATED' : type === 'CUSTOM' ? 'BRIDGE' : 'TEXTBOOK';
      const kind = VALID_SLOT_KINDS.has(raw?.kind) ? raw.kind : inferredKind;
      const fallbackHours =
        sourceLessonIds.length > 0
          ? sourceLessonIds.reduce(
              (sum, id) => sum + toPositiveHours(unitLessonMap.get(id)?.hours, DEFAULT_LESSON_HOURS),
              0
            )
          : DEFAULT_CUSTOM_HOURS;
      const baseSlotId = raw?.slotId ? String(raw.slotId) : `${theme.id || 'THEME'}_SLOT_${String(idx + 1).padStart(LESSON_PAD_WIDTH, '0')}`;
      let slotId = baseSlotId;
      let dedupe = 2;
      while (usedIds.has(slotId)) {
        slotId = `${baseSlotId}_${dedupe}`;
        dedupe += 1;
      }
      usedIds.add(slotId);

      const firstLesson = sourceLessonIds.length > 0 ? unitLessonMap.get(sourceLessonIds[0]) : null;
      return {
        slotId,
        type,
        kind,
        title: raw?.title ? String(raw.title) : firstLesson?.title || CUSTOM_KIND_DEFAULT_TITLES[kind],
        hours: toNonNegativeHours(raw?.hours, fallbackHours),
        sourceLessonIds,
        note: raw?.note == null ? '' : String(raw.note),
      };
    });
  }

  const omittedSet = new Set(Array.isArray(theme.omittedLessonIds) ? theme.omittedLessonIds : []);
  const slots = [];
  const prefix = theme.id ? String(theme.id) : '';
  for (const unitId of theme.unitIds || []) {
    const unit = unitMap.get(unitId);
    if (!unit || !Array.isArray(unit.lessons)) continue;
    unit.lessons.forEach((lesson, idx) => {
      const lessonId = getLessonId(unit.id, idx);
      if (omittedSet.has(lessonId)) return;
      slots.push(
        makeSingleSlot(
          {
            lessonId,
            title: lesson?.title ?? lessonId,
            hours: toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS),
          },
          lessonId,
          prefix
        )
      );
    });
  }
  return slots;
}

export function recalculateThemeHours(theme, unitMapOrList) {
  if (!theme || typeof theme !== 'object') {
    return { originalHours: 0, plannedHours: 0, savedHours: 0 };
  }
  const unitMap = toUnitMap(unitMapOrList);
  const unitIds = Array.isArray(theme.unitIds) ? [...new Set(theme.unitIds)] : [];

  const lessonHourById = new Map();
  let originalHours = 0;
  for (const unitId of unitIds) {
    const unit = unitMap.get(unitId);
    if (!unit) continue;
    originalHours += getUnitOriginalHours(unit);
    if (Array.isArray(unit.lessons)) {
      unit.lessons.forEach((lesson, idx) => {
        lessonHourById.set(getLessonId(unit.id, idx), toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS));
      });
    }
  }
  originalHours = roundHours(originalHours);

  const omittedSet = new Set(Array.isArray(theme.omittedLessonIds) ? theme.omittedLessonIds : []);
  let heldHours = 0;
  for (const lessonId of omittedSet) {
    heldHours += lessonHourById.get(lessonId) || 0;
  }

  const schedule = buildDefaultScheduleForTheme(theme, unitMap);
  const plannedHours = roundHours(
    schedule.reduce((sum, slot) => sum + toNonNegativeHours(slot?.hours, 0), 0)
  );
  const activeOriginalHours = Math.max(0, roundHours(originalHours - heldHours));
  const savedHours = Math.max(0, roundHours(activeOriginalHours - plannedHours));

  return {
    originalHours,
    plannedHours,
    savedHours,
  };
}

export function mergeScheduleSlots(schedule, selectedSlotIds, options = {}) {
  if (!Array.isArray(schedule)) return [];
  const selectedSet = new Set(Array.isArray(selectedSlotIds) ? selectedSlotIds : []);
  const cloned = schedule.map(cloneSlot);

  const eligibleIndices = [];
  for (let i = 0; i < cloned.length; i += 1) {
    if (selectedSet.has(cloned[i].slotId) && cloned[i].type !== 'CUSTOM') {
      eligibleIndices.push(i);
    }
  }

  if (eligibleIndices.length < MIN_MERGE_COUNT) return cloned;

  const eligibleSlots = eligibleIndices.map((idx) => cloned[idx]);
  const flattenedLessonIds = [];
  const seenLessons = new Set();
  for (const slot of eligibleSlots) {
    for (const lessonId of slot.sourceLessonIds) {
      if (!seenLessons.has(lessonId)) {
        seenLessons.add(lessonId);
        flattenedLessonIds.push(lessonId);
      }
    }
  }

  const combinedHours = eligibleSlots.reduce((sum, slot) => sum + toNonNegativeHours(slot.hours, 0), 0);
  const defaultMergedHours = Math.max(DEFAULT_LESSON_HOURS, roundHours(combinedHours - 1));
  const providedHours = options?.hours;
  const mergedHours =
    providedHours !== undefined && providedHours !== null && Number.isFinite(Number(providedHours))
      ? toNonNegativeHours(providedHours, defaultMergedHours)
      : defaultMergedHours;

  const trimmedTitle = typeof options?.title === 'string' ? options.title.trim() : '';
  const mergedTitle =
    trimmedTitle || `${eligibleSlots[0].title} 외 ${eligibleSlots.length - 1}차시 통합`;

  const mergedSlot = {
    slotId: createUniqueSlotId(cloned, 'MERGED'),
    type: 'MERGED',
    kind: 'INTEGRATED',
    title: mergedTitle,
    hours: mergedHours,
    sourceLessonIds: flattenedLessonIds,
    note: typeof options?.note === 'string' ? options.note : '',
  };

  const insertIndex = eligibleIndices[0];
  const removeSet = new Set(eligibleIndices);
  const result = [];
  for (let i = 0; i < cloned.length; i += 1) {
    if (i === insertIndex) {
      result.push(mergedSlot);
      continue;
    }
    if (removeSet.has(i)) continue;
    result.push(cloned[i]);
  }
  return result;
}

export function unmergeScheduleSlot(schedule, slotId, lessonMapOrUnits) {
  if (!Array.isArray(schedule)) return [];
  const lessonMap = toLessonMap(lessonMapOrUnits);
  const cloned = schedule.map(cloneSlot);
  const targetIndex = cloned.findIndex((slot) => slot.slotId === slotId);
  if (targetIndex === -1) return cloned;

  const target = cloned[targetIndex];
  if (target.type !== 'MERGED' || target.sourceLessonIds.length === 0) return cloned;

  const existingIds = new Set(cloned.filter((s) => s.slotId !== slotId).map((s) => s.slotId));
  const restoredSlots = target.sourceLessonIds.map((lessonId) => {
    const lesson = lessonMap.get(lessonId);
    let nextSlotId = lessonId;
    let suffix = 2;
    while (existingIds.has(nextSlotId)) {
      nextSlotId = `${lessonId}_${suffix}`;
      suffix += 1;
    }
    existingIds.add(nextSlotId);
    return {
      slotId: nextSlotId,
      type: 'SINGLE',
      kind: 'TEXTBOOK',
      title: lesson?.title || lessonId,
      hours: toPositiveHours(lesson?.hours, DEFAULT_LESSON_HOURS),
      sourceLessonIds: [lessonId],
      note: '',
    };
  });

  return [...cloned.slice(0, targetIndex), ...restoredSlots, ...cloned.slice(targetIndex + 1)];
}

export function moveScheduleSlot(schedule, slotId, direction) {
  if (!Array.isArray(schedule)) return [];
  const cloned = schedule.map(cloneSlot);
  const step = direction < 0 ? -1 : direction > 0 ? 1 : 0;
  if (step === 0) return cloned;

  const index = cloned.findIndex((slot) => slot.slotId === slotId);
  if (index === -1) return cloned;

  const targetIndex = index + step;
  if (targetIndex < 0 || targetIndex >= cloned.length) return cloned;

  const temp = cloned[index];
  cloned[index] = cloned[targetIndex];
  cloned[targetIndex] = temp;
  return cloned;
}

export function insertCustomSlot(schedule, options = {}) {
  const cloned = Array.isArray(schedule) ? schedule.map(cloneSlot) : [];
  const safeKind = VALID_SLOT_KINDS.has(options?.kind) ? options.kind : 'BRIDGE';
  const trimmedTitle = typeof options?.title === 'string' ? options.title.trim() : '';

  const customSlot = {
    slotId: createUniqueSlotId(cloned, 'CUSTOM'),
    type: 'CUSTOM',
    kind: safeKind,
    title: trimmedTitle || CUSTOM_KIND_DEFAULT_TITLES[safeKind],
    hours: toNonNegativeHours(options?.hours, DEFAULT_CUSTOM_HOURS),
    sourceLessonIds: [],
    note: typeof options?.note === 'string' ? options.note : '',
  };

  if (options?.afterSlotId) {
    const afterIndex = cloned.findIndex((slot) => slot.slotId === options.afterSlotId);
    if (afterIndex !== -1) {
      return [...cloned.slice(0, afterIndex + 1), customSlot, ...cloned.slice(afterIndex + 1)];
    }
  }
  return [...cloned, customSlot];
}

export function removeCustomSlot(schedule, slotId) {
  if (!Array.isArray(schedule)) return [];
  const cloned = schedule.map(cloneSlot);
  const target = cloned.find((slot) => slot.slotId === slotId);
  if (!target || target.type !== 'CUSTOM') return cloned;
  return cloned.filter((slot) => slot.slotId !== slotId);
}

export function holdLessonSlot(theme, slotId) {
  if (!theme || typeof theme !== 'object') return theme;
  const schedule = Array.isArray(theme.integratedSchedule)
    ? theme.integratedSchedule.map(cloneSlot)
    : [];
  const omittedLessonIds = Array.isArray(theme.omittedLessonIds)
    ? [...new Set(theme.omittedLessonIds.filter(Boolean).map(String))]
    : [];

  const target = schedule.find((slot) => slot.slotId === slotId);
  if (!target || target.type !== 'SINGLE' || target.sourceLessonIds.length !== 1) {
    return {
      ...theme,
      integratedSchedule: schedule,
      omittedLessonIds,
    };
  }

  const lessonId = target.sourceLessonIds[0];
  if (!omittedLessonIds.includes(lessonId)) {
    omittedLessonIds.push(lessonId);
  }

  return {
    ...theme,
    integratedSchedule: schedule.filter((slot) => slot.slotId !== slotId),
    omittedLessonIds,
  };
}

export function restoreHeldLesson(theme, lessonId, lessonMapOrUnits) {
  if (!theme || typeof theme !== 'object') return theme;
  const schedule = Array.isArray(theme.integratedSchedule)
    ? theme.integratedSchedule.map(cloneSlot)
    : [];
  const omittedLessonIds = Array.isArray(theme.omittedLessonIds)
    ? [...new Set(theme.omittedLessonIds.filter(Boolean).map(String))]
    : [];

  if (!lessonId || !omittedLessonIds.includes(lessonId)) {
    return {
      ...theme,
      integratedSchedule: schedule,
      omittedLessonIds,
    };
  }

  const nextOmitted = omittedLessonIds.filter((id) => id !== lessonId);
  const alreadyPresent = schedule.some((slot) => slot.sourceLessonIds.includes(lessonId));
  if (alreadyPresent) {
    return {
      ...theme,
      integratedSchedule: schedule,
      omittedLessonIds: nextOmitted,
    };
  }

  const lessonMap = toLessonMap(lessonMapOrUnits);
  const lesson = lessonMap.get(lessonId);
  const prefix = theme.id ? String(theme.id) : '';
  const baseSlot = makeSingleSlot(lesson, lessonId, prefix);
  const existingIds = new Set(schedule.map((s) => s.slotId));
  let slotId = baseSlot.slotId;
  let suffix = 2;
  while (existingIds.has(slotId)) {
    slotId = `${baseSlot.slotId}_${suffix}`;
    suffix += 1;
  }
  baseSlot.slotId = slotId;

  const targetUnitId = lesson?.unitId || String(lessonId).replace(/_L\d+$/, '');
  let insertAfter = -1;
  for (let i = 0; i < schedule.length; i += 1) {
    const matchesUnit = schedule[i].sourceLessonIds.some((id) => id.startsWith(`${targetUnitId}_L`));
    if (matchesUnit) insertAfter = i;
  }

  const nextSchedule =
    insertAfter !== -1
      ? [...schedule.slice(0, insertAfter + 1), baseSlot, ...schedule.slice(insertAfter + 1)]
      : [...schedule, baseSlot];

  return {
    ...theme,
    integratedSchedule: nextSchedule,
    omittedLessonIds: nextOmitted,
  };
}

export function computeCoverageAudit({ units = [], themes = [], standards = [], edges = [] } = {}) {
  const safeUnits = Array.isArray(units) ? units : [];
  const safeThemes = Array.isArray(themes) ? themes : [];
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeEdges = Array.isArray(edges) ? edges : [];

  const unitMap = toUnitMap(safeUnits);
  const allLessons = getAllLessonsFromUnits(safeUnits);

  const unitToTheme = new Map();
  const globallyOmittedLessons = new Set();
  const themeSchedules = new Map();

  for (const theme of safeThemes) {
    if (!theme?.id) continue;
    const schedule = buildDefaultScheduleForTheme(theme, unitMap);
    themeSchedules.set(theme.id, schedule);

    for (const lessonId of theme.omittedLessonIds || []) {
      if (lessonId) globallyOmittedLessons.add(String(lessonId));
    }

    for (const unitId of theme.unitIds || []) {
      if (!unitToTheme.has(unitId)) {
        unitToTheme.set(unitId, theme);
      }
    }
  }

  const lessonsByUnit = new Map();
  for (const lesson of allLessons) {
    if (!lessonsByUnit.has(lesson.unitId)) lessonsByUnit.set(lesson.unitId, []);
    lessonsByUnit.get(lesson.unitId).push(lesson);
  }

  const lessonSlotLookupByTheme = new Map();
  for (const [themeId, schedule] of themeSchedules.entries()) {
    const slotByLesson = new Map();
    for (const slot of schedule) {
      for (const lessonId of slot.sourceLessonIds || []) {
        slotByLesson.set(lessonId, slot);
      }
    }
    lessonSlotLookupByTheme.set(themeId, slotByLesson);
  }

  let totalLessons = 0;
  let coveredLessons = 0;
  let integratedLessons = 0;
  let omittedLessons = 0;

  let coveredUnits = 0;
  let omittedUnits = 0;

  const unitStatusById = new Map();
  const unitRows = safeUnits.map((unit) => {
    const unitLessons = lessonsByUnit.get(unit.id) || [];
    const assignedTheme = unitToTheme.get(unit.id) || null;
    const slotByLesson = assignedTheme ? lessonSlotLookupByTheme.get(assignedTheme.id) : null;
    const unitUnscheduled = unit.plannedWeekStart == null;

    let unitCovered = 0;
    let unitIntegrated = 0;
    let unitOmitted = 0;

    const lessonStatuses = unitLessons.map((lesson) => {
      totalLessons += 1;
      const isOmitted = globallyOmittedLessons.has(lesson.lessonId);
      const slot = slotByLesson?.get(lesson.lessonId) || null;

      let status = '단독';
      if (isOmitted || unitUnscheduled || (assignedTheme && !slot)) {
        status = '누락';
        unitOmitted += 1;
        omittedLessons += 1;
      } else if (slot?.type === 'MERGED') {
        status = '통합';
        unitIntegrated += 1;
        unitCovered += 1;
        integratedLessons += 1;
        coveredLessons += 1;
      } else {
        status = '단독';
        unitCovered += 1;
        coveredLessons += 1;
      }

      return {
        ...lesson,
        status,
        themeId: assignedTheme?.id || null,
        slotId: slot?.slotId || null,
      };
    });

    let status = '단독';
    if (unitUnscheduled || (unitLessons.length > 0 && unitOmitted === unitLessons.length)) {
      status = '누락';
      omittedUnits += 1;
    } else if (unitOmitted > 0) {
      status = '부분누락';
      omittedUnits += 1;
    } else if (unitIntegrated > 0) {
      status = '통합';
      coveredUnits += 1;
    } else {
      status = '단독';
      coveredUnits += 1;
    }

    const row = {
      unitId: unit.id,
      subject: unit.subject ?? '',
      semester: unit.semester ?? (unit.plannedWeekStart > SEMESTER_SPLIT_WEEK ? 2 : 1),
      unitNumber: unit.unitNumber ?? 0,
      title: unit.title ?? '',
      plannedWeekStart: unit.plannedWeekStart ?? null,
      plannedWeekEnd: unit.plannedWeekEnd ?? null,
      totalHours: getUnitOriginalHours(unit),
      themeId: assignedTheme?.id || null,
      themeTitle: assignedTheme?.title || null,
      totalLessons: unitLessons.length,
      coveredLessons: unitCovered,
      integratedLessons: unitIntegrated,
      omittedLessons: unitOmitted,
      status,
      lessonStatuses,
    };
    unitStatusById.set(unit.id, row);
    return row;
  });

  const stdToUnits = new Map();
  for (const unit of safeUnits) {
    for (const stdId of unit.standardIds || []) {
      if (!stdToUnits.has(stdId)) stdToUnits.set(stdId, []);
      stdToUnits.get(stdId).push(unit.id);
    }
  }

  const g3StandardRows = [];
  const referenceStandardRows = [];
  let g3CoveredStandards = 0;
  let g3OmittedStandards = 0;

  for (const std of safeStandards) {
    if (!std?.id) continue;
    const linkedUnitIds = stdToUnits.get(std.id) || [];
    const linkedUnitRows = linkedUnitIds.map((id) => unitStatusById.get(id)).filter(Boolean);

    if (linkedUnitIds.length === 0) {
      referenceStandardRows.push({
        id: std.id,
        subject: std.subject ?? '',
        gradeBand: std.gradeBand ?? '',
        domain: std.domain ?? '',
        text: std.text ?? '',
        coreIdea: std.coreIdea ?? '',
        driveUrl: std.driveUrl ?? null,
        category: 'REFERENCE',
        status: '참고',
        linkedUnitIds: [],
        linkedUnits: [],
        linkedUnitCount: 0,
        omittedUnitIds: [],
      });
      continue;
    }

    const omittedUnitIds = linkedUnitRows
      .filter((row) => row.status === '누락' || row.status === '부분누락')
      .map((row) => row.unitId);
    const hasIntegrated = linkedUnitRows.some((row) => row.status === '통합');
    const allUnitsOmitted = omittedUnitIds.length === linkedUnitRows.length;

    let status = '달성';
    if (allUnitsOmitted) {
      status = '누락';
      g3OmittedStandards += 1;
    } else if (omittedUnitIds.length > 0) {
      status = '부분누락';
      g3OmittedStandards += 1;
    } else if (hasIntegrated) {
      status = '통합달성';
      g3CoveredStandards += 1;
    } else {
      status = '달성';
      g3CoveredStandards += 1;
    }

    g3StandardRows.push({
      id: std.id,
      subject: std.subject ?? '',
      gradeBand: std.gradeBand ?? '',
      domain: std.domain ?? '',
      text: std.text ?? '',
      coreIdea: std.coreIdea ?? '',
      driveUrl: std.driveUrl ?? null,
      category: 'G3_REQUIRED',
      status,
      linkedUnitIds,
      linkedUnits: linkedUnitRows.map((row) => ({
        unitId: row.unitId,
        subject: row.subject,
        title: row.title,
        status: row.status,
      })),
      linkedUnitCount: linkedUnitIds.length,
      omittedUnitIds,
    });
  }

  let activeConflicts = 0;
  for (const edge of safeEdges) {
    if (isConflictEdge(edge, unitMap)) activeConflicts += 1;
  }

  return {
    summary: {
      totalUnits: safeUnits.length,
      coveredUnits,
      omittedUnits,
      totalLessons,
      coveredLessons,
      integratedLessons,
      omittedLessons,
      g3TotalStandards: g3StandardRows.length,
      g3CoveredStandards,
      g3OmittedStandards,
      refTotalStandards: referenceStandardRows.length,
      activeConflicts,
    },
    unitRows,
    g3StandardRows,
    referenceStandardRows,
  };
}

function getConceptIds(unit) {
  const teaches = (unit?.teachesConcepts || []).map((c) => c?.conceptId).filter(Boolean);
  const requires = (unit?.requiresConcepts || []).map((c) => c?.conceptId).filter(Boolean);
  return new Set([...teaches, ...requires]);
}

function getMeaningfulKeywords(unit) {
  return (unit?.themeKeywords || []).filter((kw) => kw && !STOP_KEYWORDS.has(kw));
}

export function computeInstantGraphSuggestions(selectedUnitId, units = [], edges = [], themes = []) {
  if (!selectedUnitId || !Array.isArray(units) || units.length === 0) return [];
  const unitMap = toUnitMap(units);
  const selectedUnit = unitMap.get(selectedUnitId);
  if (!selectedUnit) return [];

  const safeEdges = Array.isArray(edges) ? edges : [];
  const safeThemes = Array.isArray(themes) ? themes : [];
  const existingThemeKeys = new Set(
    safeThemes.map((t) => [...new Set(t?.unitIds || [])].sort().join('|'))
  );

  const selectedConcepts = getConceptIds(selectedUnit);
  const selectedKeywords = new Set(getMeaningfulKeywords(selectedUnit));

  const candidates = new Map();

  function upsertCandidate(partnerIds, meta) {
    const uniqueIds = [...new Set([selectedUnitId, ...partnerIds])].filter((id) => unitMap.has(id));
    if (uniqueIds.length < MIN_MERGE_COUNT) return;
    const key = [...uniqueIds].sort().join('|');
    const prev = candidates.get(key);
    if (!prev) {
      candidates.set(key, {
        key,
        unitIds: uniqueIds,
        score: meta.score,
        category: meta.category,
        reasons: [meta.reason],
        focusLabel: meta.focusLabel,
      });
      return;
    }
    prev.score += meta.score;
    if (!prev.reasons.includes(meta.reason)) prev.reasons.push(meta.reason);
    if (meta.category === '역전해소') prev.category = '역전해소';
    if (!prev.focusLabel && meta.focusLabel) prev.focusLabel = meta.focusLabel;
  }

  const conflictPartnerIds = [];
  for (const edge of safeEdges) {
    if (edge?.sourceUnitId !== selectedUnitId && edge?.targetUnitId !== selectedUnitId) continue;
    const partnerId = edge.sourceUnitId === selectedUnitId ? edge.targetUnitId : edge.sourceUnitId;
    const partner = unitMap.get(partnerId);
    if (!partner) continue;

    if (edge.type === 'REQUIRES') {
      const conflict = isConflictEdge(edge, unitMap);
      if (conflict) conflictPartnerIds.push(partnerId);
      upsertCandidate([partnerId], {
        score: conflict ? SCORE_WEIGHTS.REQUIRES_CONFLICT : SCORE_WEIGHTS.REQUIRES_LINK,
        category: conflict ? '역전해소' : '주제융합',
        reason: edge.rationale || `${selectedUnit.subject}·${partner.subject} 선수 위계 연계`,
        focusLabel: conflict ? '선행 위계 조정' : '위계 연계',
      });
    } else if (edge.type === 'THEMATIC') {
      upsertCandidate([partnerId], {
        score: SCORE_WEIGHTS.THEMATIC_LINK,
        category: '주제융합',
        reason: edge.rationale || `${selectedUnit.subject}·${partner.subject} 주제 연계`,
        focusLabel: getMeaningfulKeywords(partner).find((kw) => selectedKeywords.has(kw)) || '주제 융합',
      });
    }
  }

  if (conflictPartnerIds.length >= 2) {
    upsertCandidate(conflictPartnerIds.slice(0, 2), {
      score: SCORE_WEIGHTS.REQUIRES_CONFLICT + 15,
      category: '역전해소',
      reason: `${selectedUnit.title}과(와) 연결된 선행 역전 단원을 묶어 주차 조정·통합 운영`,
      focusLabel: '연쇄 역전 해소',
    });
  }

  for (const other of units) {
    if (!other?.id || other.id === selectedUnitId) continue;
    const otherConcepts = getConceptIds(other);
    const sharedConcepts = [...selectedConcepts].filter((c) => otherConcepts.has(c));
    const sharedKeywords = getMeaningfulKeywords(other).filter((kw) => selectedKeywords.has(kw));

    if (sharedConcepts.length === 0 && sharedKeywords.length === 0) continue;

    let bonus = sharedConcepts.length * SCORE_WEIGHTS.SHARED_CONCEPT + sharedKeywords.length * SCORE_WEIGHTS.SHARED_KEYWORD;
    if (other.subject !== selectedUnit.subject) bonus += SCORE_WEIGHTS.CROSS_SUBJECT_BONUS;
    if (other.semester === selectedUnit.semester) bonus += SCORE_WEIGHTS.SAME_SEMESTER_BONUS;

    const focusKeyword = sharedKeywords[0] || '';
    const reasonParts = [];
    if (sharedKeywords.length > 0) reasonParts.push(`공통 키워드 '${sharedKeywords.slice(0, 2).join('·')}'`);
    if (sharedConcepts.length > 0) reasonParts.push(`공통 핵심개념 ${sharedConcepts.length}개`);

    upsertCandidate([other.id], {
      score: bonus,
      category: '주제융합',
      reason: `${selectedUnit.subject}·${other.subject} ${reasonParts.join(', ')} 기반 연계`,
      focusLabel: focusKeyword || '개념 융합',
    });
  }

  const ranked = [...candidates.values()]
    .map((item) => {
      const groupUnits = item.unitIds
        .map((id) => unitMap.get(id))
        .filter(Boolean)
        .sort((a, b) => (a.plannedWeekStart ?? 1) - (b.plannedWeekStart ?? 1));
      const sameSemesterBonus =
        new Set(groupUnits.map((u) => u.semester)).size === 1 ? SCORE_WEIGHTS.SAME_SEMESTER_BONUS : 0;
      const crossSubjectBonus =
        new Set(groupUnits.map((u) => u.subject)).size > 1 ? SCORE_WEIGHTS.CROSS_SUBJECT_BONUS : 0;
      const existingPenalty = existingThemeKeys.has(item.key) ? SCORE_WEIGHTS.EXISTING_THEME_PENALTY : 0;
      return {
        ...item,
        groupUnits,
        finalScore: item.score + sameSemesterBonus + crossSubjectBonus + existingPenalty,
      };
    })
    .filter((item) => item.groupUnits.length >= MIN_MERGE_COUNT)
    .sort((a, b) => b.finalScore - a.finalScore);

  return ranked.slice(0, MAX_SUGGESTIONS).map((item, idx) => {
    const starts = item.groupUnits.map((u) => u.plannedWeekStart ?? 1);
    const ends = item.groupUnits.map((u) => u.plannedWeekEnd ?? u.plannedWeekStart ?? 1);
    const recommendedWeekStart = Math.max(1, Math.min(...starts));
    const recommendedWeekEnd = Math.min(
      TOTAL_SCHOOL_WEEKS,
      Math.max(recommendedWeekStart + MIN_SUGGESTION_SPAN_WEEKS, ...ends)
    );
    const totalHours = item.groupUnits.reduce((sum, u) => sum + getUnitOriginalHours(u), 0);
    const maxReasonableSaving = Math.max(1, totalHours - item.groupUnits.length);
    const expectedSavedHours = Math.min(
      maxReasonableSaving,
      Math.max(1, Math.round(totalHours * ESTIMATED_SAVING_RATIO))
    );
    const subjectsLabel = [...new Set(item.groupUnits.map((u) => u.subject))].join('·');
    const keywordLabel = item.focusLabel || '교과 연계';

    return {
      id: `SUG_${selectedUnitId}_${idx + 1}`,
      title: `${keywordLabel} (${subjectsLabel} 통합)`,
      unitIds: item.groupUnits.map((u) => u.id),
      category: item.category,
      rationale: item.reasons[0],
      expectedSavedHours,
      recommendedWeekStart,
      recommendedWeekEnd,
      color: SUGGESTION_COLORS[idx % SUGGESTION_COLORS.length],
      semester: recommendedWeekStart <= SEMESTER_SPLIT_WEEK ? 1 : 2,
    };
  });
}
