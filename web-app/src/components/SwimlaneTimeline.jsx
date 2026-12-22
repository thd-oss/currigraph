import React, { useMemo, useRef, useState, useEffect } from 'react';
import { AlertTriangle, CheckSquare, Square, Link2, Layers, ArrowLeftRight, FolderKanban } from 'lucide-react';
import {
  SUBJECTS,
  TOTAL_WEEKS,
  SEMESTER_RANGES,
  isEdgeInConflict,
  assignSubLanes,
} from '../utils/graphLogic.js';
import SubjectDot from './ui/SubjectDot.jsx';

const SUBJECT_COL_W = 112;
const LANE_PAD_Y = 12;
const CARD_H = 58;
const SUBLANE_GAP = 8;
const PROJECT_LANE_PAD_Y = 8;
const PROJECT_BLOCK_H = 34;
const PROJECT_BLOCK_GAP = 6;
const SEMESTER_KEYS = ['S1', 'S2', 'ALL'];

export default function SwimlaneTimeline({
  units,
  edges,
  conceptsMap,
  themes,
  selectedUnitId,
  selectedEdgeId,
  checkedUnitIds,
  highlightedThemeId,
  semesterMode,
  onChangeSemesterMode,
  onSelectUnit,
  onSelectEdge,
  onToggleCheckUnit,
  onPreviewUnitWeeks,
  onCommitUnitWeeks,
  onOpenProjectStudio,
}) {
  const [compact, setCompact] = useState(true);
  const [edgeFilter, setEdgeFilter] = useState('FOCUS');
  const [hoveredUnitId, setHoveredUnitId] = useState(null);
  const [dragInfo, setDragInfo] = useState(null);
  const [internalSemesterMode, setInternalSemesterMode] = useState('S1');
  const dragRef = useRef(null);

  const activeSemesterMode = semesterMode || internalSemesterMode;
  const setSemesterMode = onChangeSemesterMode || setInternalSemesterMode;
  const range = SEMESTER_RANGES[activeSemesterMode] || SEMESTER_RANGES.ALL;
  const visibleStartWeek = range.start;
  const visibleEndWeek = range.end;
  const visibleWeekCount = visibleEndWeek - visibleStartWeek + 1;

  const colW = activeSemesterMode === 'ALL' ? (compact ? 34 : 60) : (compact ? 64 : 84);
  const trackWidth = visibleWeekCount * colW;

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const visibleUnits = useMemo(
    () =>
      units.filter(
        (u) => u.plannedWeekEnd >= visibleStartWeek && u.plannedWeekStart <= visibleEndWeek
      ),
    [units, visibleStartWeek, visibleEndWeek]
  );

  const visibleThemes = useMemo(
    () =>
      (themes || []).filter(
        (th) => th.plannedWeekEnd >= visibleStartWeek && th.plannedWeekStart <= visibleEndWeek
      ),
    [themes, visibleStartWeek, visibleEndWeek]
  );

  const projectLaneLayout = useMemo(() => {
    const { laneCount, subLaneByUnitId } = assignSubLanes(visibleThemes);
    const height =
      visibleThemes.length === 0
        ? 42
        : PROJECT_LANE_PAD_Y * 2 +
          laneCount * PROJECT_BLOCK_H +
          (laneCount - 1) * PROJECT_BLOCK_GAP;
    return { laneCount, subLaneByUnitId, height };
  }, [visibleThemes]);

  const layout = useMemo(() => {
    const rows = [];
    const unitRects = new Map();
    let currentTop = 0;

    const activeSubjects = SUBJECTS.filter((s) => visibleUnits.some((u) => u.subject === s));
    const displaySubjects = activeSubjects.length ? activeSubjects : SUBJECTS.slice(0, 6);

    for (const subject of displaySubjects) {
      const subjectUnits = visibleUnits.filter((u) => u.subject === subject);
      const { laneCount, subLaneByUnitId } = assignSubLanes(subjectUnits);
      const rowHeight = LANE_PAD_Y * 2 + laneCount * CARD_H + (laneCount - 1) * SUBLANE_GAP;
      const totalHours = subjectUnits.reduce((acc, u) => acc + (u.totalHours || 0), 0);

      for (const u of subjectUnits) {
        const subLane = subLaneByUnitId[u.id] || 0;
        const clampedStart = Math.max(visibleStartWeek, u.plannedWeekStart);
        const clampedEnd = Math.min(visibleEndWeek, u.plannedWeekEnd);
        const left = (clampedStart - visibleStartWeek) * colW + 3;
        const width = Math.max(colW - 6, (clampedEnd - clampedStart + 1) * colW - 6);
        const topInRow = LANE_PAD_Y + subLane * (CARD_H + SUBLANE_GAP);
        const globalTop = currentTop + topInRow;

        unitRects.set(u.id, {
          left,
          right: left + width,
          width,
          topInRow,
          globalTop,
          centerY: globalTop + CARD_H / 2,
        });
      }

      rows.push({ subject, top: currentTop, height: rowHeight, subjectUnits, totalHours });
      currentTop += rowHeight;
    }

    return { rows, unitRects, totalHeight: currentTop };
  }, [visibleUnits, colW, visibleStartWeek, visibleEndWeek]);

  const unitStatusMap = useMemo(() => {
    const map = new Map();
    for (const u of units) {
      map.set(u.id, { hasConflict: false, hasBridge: false, themeTitles: [] });
    }
    for (const edge of edges) {
      if (isEdgeInConflict(edge, unitMap)) {
        if (map.has(edge.sourceUnitId)) map.get(edge.sourceUnitId).hasConflict = true;
        if (map.has(edge.targetUnitId)) map.get(edge.targetUnitId).hasConflict = true;
      } else if (edge.type === 'REQUIRES' && edge.resolution?.mode === 'bridged') {
        if (map.has(edge.targetUnitId)) map.get(edge.targetUnitId).hasBridge = true;
      }
    }
    for (const th of themes) {
      for (const uid of th.unitIds || []) {
        if (map.has(uid)) map.get(uid).themeTitles.push(th.title);
      }
    }
    return map;
  }, [units, edges, themes, unitMap]);

  useEffect(() => {
    if (!dragInfo) return undefined;

    const handleMove = (e) => {
      const state = dragRef.current;
      if (!state) return;
      const dx = e.clientX - state.startClientX;
      if (Math.abs(dx) > 4) state.moved = true;

      const rawDelta = Math.round(dx / state.colW);
      const minDelta = 1 - state.origStart;
      const maxDelta = TOTAL_WEEKS - state.origEnd;
      const clampedDelta = Math.max(minDelta, Math.min(maxDelta, rawDelta));

      if (clampedDelta !== state.lastDelta) {
        state.lastDelta = clampedDelta;
        onPreviewUnitWeeks(
          state.unitId,
          state.origStart + clampedDelta,
          state.origEnd + clampedDelta
        );
      }
    };

    const handleUp = () => {
      const state = dragRef.current;
      dragRef.current = null;
      setDragInfo(null);
      if (!state) return;

      if (!state.moved) {
        onSelectUnit(state.unitId);
      } else if (state.lastDelta !== 0) {
        onCommitUnitWeeks(
          state.unitId,
          state.origStart + state.lastDelta,
          state.origEnd + state.lastDelta
        );
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragInfo, onPreviewUnitWeeks, onCommitUnitWeeks, onSelectUnit]);

  const startDrag = (e, unit) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const state = {
      unitId: unit.id,
      startClientX: e.clientX,
      origStart: unit.plannedWeekStart,
      origEnd: unit.plannedWeekEnd,
      lastDelta: 0,
      moved: false,
      colW,
    };
    dragRef.current = state;
    setDragInfo({ unitId: unit.id });
  };

  const focusUnitId = hoveredUnitId || selectedUnitId || null;

  const visibleEdges = useMemo(() => {
    if (edgeFilter === 'NONE') return [];

    const hasFocus = Boolean(focusUnitId || selectedEdgeId);

    return edges
      .map((edge) => {
        const sRect = layout.unitRects.get(edge.sourceUnitId);
        const tRect = layout.unitRects.get(edge.targetUnitId);
        const sUnit = unitMap.get(edge.sourceUnitId);
        const tUnit = unitMap.get(edge.targetUnitId);
        if (!sRect || !tRect || !sUnit || !tUnit) return null;

        const conflict = isEdgeInConflict(edge, unitMap);
        const bridged = edge.type === 'REQUIRES' && edge.resolution?.mode === 'bridged';
        const ignored = edge.type === 'REQUIRES' && edge.resolution?.mode === 'ignored';
        const isFocusedEdge =
          selectedEdgeId === edge.id ||
          (focusUnitId && (edge.sourceUnitId === focusUnitId || edge.targetUnitId === focusUnitId));

        if (edgeFilter === 'FOCUS') {
          if (hasFocus && !isFocusedEdge) return null;
          if (!hasFocus && !conflict) return null;
        }
        if (edgeFilter === 'CONFLICT' && !conflict) return null;
        if (edgeFilter === 'REQUIRES' && edge.type !== 'REQUIRES') return null;
        if (edgeFilter === 'THEMATIC' && edge.type !== 'THEMATIC') return null;

        let x1;
        let y1 = sRect.centerY;
        let x2;
        let y2 = tRect.centerY;
        let cx1;
        let cy1;
        let cx2;
        let cy2;

        const invertedWeeks = sUnit.plannedWeekStart > tUnit.plannedWeekStart;

        if (invertedWeeks && edge.type === 'REQUIRES') {
          x1 = sRect.left;
          x2 = tRect.right;
          const span = Math.abs(x1 - x2);
          const lift = Math.abs(y1 - y2) < 20 ? -36 : 0;
          cx1 = x1 - Math.max(36, span * 0.34);
          cy1 = y1 + lift;
          cx2 = x2 + Math.max(36, span * 0.34);
          cy2 = y2 + lift;
        } else if (sRect.right < tRect.left) {
          x1 = sRect.right;
          x2 = tRect.left;
          const span = x2 - x1;
          cx1 = x1 + Math.max(24, span * 0.42);
          cy1 = y1;
          cx2 = x2 - Math.max(24, span * 0.42);
          cy2 = y2;
        } else {
          x1 = sRect.left + sRect.width * 0.5;
          x2 = tRect.left + tRect.width * 0.5;
          cx1 = Math.min(x1, x2) - 34;
          cy1 = y1;
          cx2 = Math.min(x1, x2) - 34;
          cy2 = y2;
        }

        const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
        const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
        const conceptName =
          conceptsMap.get(edge.conceptIds?.[0])?.canonicalName?.split(' ')[0] || '선수기능';
        const weekGap = sUnit.plannedWeekStart - tUnit.plannedWeekStart;

        return {
          edge,
          conflict,
          bridged,
          ignored,
          isFocusedEdge: Boolean(isFocusedEdge),
          path: `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`,
          midX,
          midY,
          conceptName,
          weekGap,
        };
      })
      .filter(Boolean);
  }, [edges, edgeFilter, focusUnitId, selectedEdgeId, layout.unitRects, unitMap, conceptsMap]);

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-0.5 bg-slate-200/75 border border-slate-200 rounded-lg text-xs font-semibold">
            {SEMESTER_KEYS.map((key) => {
              const info = SEMESTER_RANGES[key];
              const active = activeSemesterMode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSemesterMode(key)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {info.label}
                </button>
              );
            })}
          </div>

          <select
            value={edgeFilter}
            onChange={(e) => setEdgeFilter(e.target.value)}
            aria-label="연결선 표시"
            className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-[var(--border-strong)] rounded-lg cursor-pointer"
          >
            <option value="FOCUS">연결선: 포커스</option>
            <option value="CONFLICT">연결선: 위계 역전</option>
            <option value="REQUIRES">연결선: 선수 관계</option>
            <option value="THEMATIC">연결선: 주제 통합</option>
            <option value="ALL">연결선: 전체</option>
            <option value="NONE">연결선: 숨김</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden 2xl:flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-red-600" />
              위계 역전
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-amber-500" />
              브릿지
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-blue-500" />
              정상 선수
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dotted border-teal-600" />
              주제 통합
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
            {compact ? '넓게 보기' : '한눈에 보기'}
          </button>
        </div>
      </div>

      <div className="scroll-pane flex-1 overflow-auto relative">
        <div style={{ width: SUBJECT_COL_W + trackWidth }} className="min-h-full">
          <div className="sticky top-0 z-30 flex bg-slate-100 border-b border-slate-200">
            <div
              style={{ width: SUBJECT_COL_W }}
              className="sticky left-0 z-40 shrink-0 bg-slate-100 border-r border-slate-200 px-3 py-2 flex flex-col justify-center"
            >
              <span className="text-xs font-semibold text-slate-700">교과 레인</span>
            </div>

            <div style={{ width: trackWidth }} className="flex flex-col">
              <div className="flex border-b border-slate-200 text-[11px] font-semibold">
                {activeSemesterMode === 'ALL' ? (
                  <>
                    <div
                      style={{ width: 17 * colW }}
                      className="px-3 py-1 text-slate-700 bg-slate-100/90 border-r-2 border-slate-300"
                    >
                      1학기 (1~17주)
                    </div>
                    <div
                      style={{ width: 17 * colW }}
                      className="px-3 py-1 text-slate-700 bg-slate-50/90"
                    >
                      2학기 (18~34주)
                    </div>
                  </>
                ) : (
                  <div
                    style={{ width: trackWidth }}
                    className="px-3 py-1 text-slate-700 bg-slate-100/90"
                  >
                    {range.label}
                  </div>
                )}
              </div>

              <div className="flex">
                {Array.from({ length: visibleWeekCount }, (_, idx) => {
                  const week = visibleStartWeek + idx;
                  const isSemDivider = activeSemesterMode === 'ALL' && week === 17;
                  return (
                    <div
                      key={week}
                      style={{ width: colW }}
                      className={`py-1 text-center text-[11px] tabular-nums text-slate-500 border-r ${
                        isSemDivider
                          ? 'border-r-2 border-r-slate-300 font-semibold text-slate-700'
                          : 'border-slate-200/70'
                      }`}
                    >
                      {week}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 클릭 가능한 프로젝트 블록 레인 */}
          <div className="flex border-b border-teal-200/80 bg-teal-50/35">
            <div
              style={{ width: SUBJECT_COL_W, minHeight: projectLaneLayout.height }}
              className="sticky left-0 z-20 shrink-0 bg-teal-50/95 border-r border-teal-200/80 px-3 py-2 flex items-center gap-1.5"
            >
              <FolderKanban className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span className="text-[11px] font-bold text-teal-900 leading-tight">프로젝트</span>
            </div>
            <div
              style={{ width: trackWidth, height: projectLaneLayout.height }}
              className="relative"
            >
              <div className="absolute inset-0 flex pointer-events-none">
                {Array.from({ length: visibleWeekCount }, (_, idx) => {
                  const week = visibleStartWeek + idx;
                  return (
                    <div
                      key={week}
                      style={{ width: colW }}
                      className={`h-full border-r ${
                        activeSemesterMode === 'ALL' && week === 17
                          ? 'border-r-2 border-r-slate-300'
                          : 'border-teal-100/80'
                      }`}
                    />
                  );
                })}
              </div>
              {visibleThemes.length === 0 ? (
                <div className="h-full flex items-center px-3 text-[11px] text-teal-700/80">
                  이 학기에 배치된 프로젝트 블록이 없습니다.
                </div>
              ) : (
                visibleThemes.map((th) => {
                  const clampedStart = Math.max(visibleStartWeek, th.plannedWeekStart);
                  const clampedEnd = Math.min(visibleEndWeek, th.plannedWeekEnd);
                  const left = (clampedStart - visibleStartWeek) * colW + 3;
                  const width = Math.max(colW - 6, (clampedEnd - clampedStart + 1) * colW - 6);
                  const laneIdx = projectLaneLayout.subLaneByUnitId[th.id] || 0;
                  const top = PROJECT_LANE_PAD_Y + laneIdx * (PROJECT_BLOCK_H + PROJECT_BLOCK_GAP);
                  const isHighlighted = highlightedThemeId === th.id;
                  return (
                    <button
                      key={`proj-${th.id}`}
                      type="button"
                      onClick={() => onOpenProjectStudio?.(th.id)}
                      style={{ left, width, top, height: PROJECT_BLOCK_H }}
                      title={`${th.title} (${th.plannedWeekStart}~${th.plannedWeekEnd}주, -${th.savedHours || 0}차시)`}
                      className={`cg-press absolute z-10 px-2.5 rounded-lg border flex items-center justify-between gap-2 text-left text-[11px] font-semibold transition-[background-color,border-color,color] duration-150 ease-[var(--ease-out)] cursor-pointer ${
                        isHighlighted
                          ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                          : 'bg-white text-teal-900 border-teal-400 hover:bg-teal-600 hover:text-white hover:border-teal-600'
                      }`}
                    >
                      <span className="truncate">{th.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums shrink-0 ${
                          isHighlighted
                            ? 'bg-white/20 text-white'
                            : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        -{th.savedHours || 0}차시
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="relative" style={{ height: layout.totalHeight }}>
            {visibleThemes.map((th) => {
              const clampedStart = Math.max(visibleStartWeek, th.plannedWeekStart);
              const clampedEnd = Math.min(visibleEndWeek, th.plannedWeekEnd);
              const bandLeft = SUBJECT_COL_W + (clampedStart - visibleStartWeek) * colW;
              const bandWidth = (clampedEnd - clampedStart + 1) * colW;
              const isHighlighted = highlightedThemeId === th.id;
              return (
                <div
                  key={th.id}
                  style={{ left: bandLeft, width: bandWidth, height: layout.totalHeight }}
                  className={`absolute top-0 pointer-events-none transition-colors ${
                    isHighlighted
                      ? 'bg-teal-100/50 border-x-2 border-teal-500'
                      : 'bg-teal-50/35 border-x border-teal-200/70'
                  }`}
                />
              );
            })}

            {layout.rows.map((row) => (
              <div
                key={row.subject}
                style={{ height: row.height }}
                className="flex border-b border-slate-200/90 relative"
              >
                <div
                  style={{ width: SUBJECT_COL_W }}
                  className="sticky left-0 z-20 shrink-0 bg-white/95 border-r border-slate-200 px-3 py-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-center gap-1.5">
                    <SubjectDot
                      subject={row.subject}
                      dotSize="w-2 h-2"
                      className="text-xs font-bold text-slate-900"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    총 {row.totalHours}차시
                  </span>
                </div>

                <div style={{ width: trackWidth }} className="relative h-full">
                  <div className="absolute inset-0 flex pointer-events-none">
                    {Array.from({ length: visibleWeekCount }, (_, idx) => {
                      const week = visibleStartWeek + idx;
                      return (
                        <div
                          key={week}
                          style={{ width: colW }}
                          className={`h-full border-r ${
                            activeSemesterMode === 'ALL' && week === 17
                              ? 'border-r-2 border-r-slate-300'
                              : 'border-slate-100'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {row.subjectUnits.map((unit) => {
                    const rect = layout.unitRects.get(unit.id);
                    const status = unitStatusMap.get(unit.id);
                    const isSelected = selectedUnitId === unit.id;
                    const isChecked = checkedUnitIds.includes(unit.id);
                    const isMoved = unit.plannedWeekStart !== unit.defaultWeekStart;
                    const isDragging = dragInfo?.unitId === unit.id;

                    return (
                      <div
                        key={unit.id}
                        onPointerDown={(e) => startDrag(e, unit)}
                        onMouseEnter={() => setHoveredUnitId(unit.id)}
                        onMouseLeave={() =>
                          setHoveredUnitId((prev) => (prev === unit.id ? null : prev))
                        }
                        style={{
                          left: rect.left,
                          top: rect.topInRow,
                          width: rect.width,
                          height: CARD_H,
                        }}
                        className={`absolute z-10 rounded-lg border px-2 py-1.5 select-none transition-shadow flex flex-col justify-between overflow-hidden ${
                          status?.hasConflict ? 'pl-2.5' : ''
                        } ${
                          isDragging ? 'cursor-grabbing shadow-md z-30' : 'cursor-grab'
                        } ${
                          status?.hasConflict
                            ? 'bg-white border-slate-200 hover:border-slate-300'
                            : isChecked
                            ? 'bg-teal-50/80 border-teal-400'
                            : 'bg-white border-slate-200 hover:border-teal-400'
                        } ${isSelected ? 'ring-2 ring-blue-600 border-blue-600' : ''}`}
                      >
                        {status?.hasConflict && (
                          <span
                            className="absolute left-0 top-0 bottom-0 w-[3px] bg-red-500 pointer-events-none"
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex items-start justify-between gap-1 min-w-0">
                          <div className="flex items-center gap-1 min-w-0">
                            <button
                              type="button"
                              title="통합 수업 빌더에 선택"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleCheckUnit(unit.id);
                              }}
                              className="shrink-0 text-slate-400 hover:text-teal-700 cursor-pointer"
                            >
                              {isChecked ? (
                                <CheckSquare className="w-3.5 h-3.5 text-teal-600" />
                              ) : (
                                <Square className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {unit.title}
                            </span>
                          </div>

                          {status?.hasConflict && (
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1 text-[10px] tabular-nums">
                          <span className="text-slate-600 truncate">
                            {unit.plannedWeekStart}~{unit.plannedWeekEnd}주 · {unit.totalHours}차시
                          </span>

                          <div className="flex items-center gap-1 shrink-0">
                            {isMoved && (
                              <span className="px-1 py-0.2 bg-blue-50 text-blue-700 rounded font-medium">
                                이동됨
                              </span>
                            )}
                            {status?.hasBridge && (
                              <span className="px-1 py-0.2 bg-amber-100 text-amber-800 rounded font-medium">
                                +브릿지
                              </span>
                            )}
                            {status?.themeTitles.length > 0 && (
                              <Link2 className="w-3 h-3 text-teal-600" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <svg
              width={trackWidth}
              height={layout.totalHeight}
              style={{ left: SUBJECT_COL_W }}
              className="absolute top-0 z-20 pointer-events-none overflow-visible"
            >
              <defs>
                <marker
                  id="arrow-conflict"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
                </marker>
                <marker
                  id="arrow-bridge"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
                </marker>
                <marker
                  id="arrow-valid"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563EB" />
                </marker>
              </defs>

              {visibleEdges.map((item) => {
                const { edge, conflict, bridged, ignored, isFocusedEdge, path } = item;
                const isSelectedEdge = selectedEdgeId === edge.id;
                const hasFocus = Boolean(focusUnitId || selectedEdgeId);
                const isAmbientFocus = edgeFilter === 'FOCUS' && !hasFocus;
                const isRelated = isSelectedEdge || isFocusedEdge;

                let stroke = '#3B82F6';
                let dash = undefined;
                let width = isRelated ? 2.4 : 1.3;
                let opacity = isAmbientFocus ? 0.18 : isRelated ? 0.95 : 0.25;
                let markerEnd = 'url(#arrow-valid)';

                if (edge.type === 'THEMATIC') {
                  stroke = '#0D9488';
                  dash = '3 4';
                  markerEnd = undefined;
                  opacity = isRelated ? 0.92 : 0.24;
                } else if (conflict) {
                  stroke = '#DC2626';
                  dash = '6 4';
                  width = isRelated ? 2.8 : 1.5;
                  opacity = isAmbientFocus ? 0.18 : isRelated ? 0.96 : 0.35;
                  markerEnd = isAmbientFocus ? undefined : 'url(#arrow-conflict)';
                } else if (bridged) {
                  stroke = '#D97706';
                  dash = '5 3';
                  width = isRelated ? 2.2 : 1.5;
                  opacity = isRelated ? 0.9 : 0.35;
                  markerEnd = 'url(#arrow-bridge)';
                } else if (ignored) {
                  stroke = '#94A3B8';
                  dash = '2 4';
                  opacity = 0.22;
                }

                return (
                  <g key={edge.id}>
                    <path
                      d={path}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={width}
                      strokeDasharray={dash}
                      strokeOpacity={opacity}
                      markerEnd={markerEnd}
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="pointer-events-auto cursor-pointer"
                      onClick={() => onSelectEdge(edge.id)}
                    />
                  </g>
                );
              })}
            </svg>

            {visibleEdges
              .filter(
                (item) =>
                  (item.conflict || item.bridged) &&
                  item.isFocusedEdge
              )
              .map((item) => (
                <button
                  key={`badge-${item.edge.id}`}
                  type="button"
                  onClick={() => onSelectEdge(item.edge.id)}
                  style={{
                    left: SUBJECT_COL_W + item.midX,
                    top: item.midY,
                  }}
                  className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shadow-xs border cursor-pointer transition-transform hover:scale-105 ${
                    item.conflict
                      ? 'bg-red-600 text-white border-red-700'
                      : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}
                >
                  {item.conflict
                    ? `${item.conceptName} (${item.weekGap}주 역전)`
                    : `${item.conceptName} (브릿지)`}
                </button>
              ))}
          </div>
        </div>
      </div>

      {checkedUnitIds.length >= 2 && (
        <div className="px-4 py-2 bg-teal-50 border-t border-teal-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-teal-900 font-medium">
            <Layers className="w-3.5 h-3.5 text-teal-700" />
            <span>
              <strong>{checkedUnitIds.length}개 단원</strong> 선택됨
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
