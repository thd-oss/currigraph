import React from 'react';
import {
  FolderOpen,
  AlertTriangle,
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { SUBJECTS, SUBJECT_DOT_COLOR } from '../utils/graphLogic.js';
import { computeModuleStats } from '../utils/advancedEngine.js';
import SubjectDot from './ui/SubjectDot.jsx';

function groupAtomsBySubject(atoms) {
  const bySubj = new Map();
  for (const atom of atoms) {
    if (!bySubj.has(atom.subject)) bySubj.set(atom.subject, []);
    bySubj.get(atom.subject).push(atom);
  }
  const ordered = [];
  for (const subj of SUBJECTS) {
    if (bySubj.has(subj)) {
      ordered.push([subj, bySubj.get(subj)]);
      bySubj.delete(subj);
    }
  }
  for (const entry of bySubj.entries()) ordered.push(entry);
  return ordered;
}

export default function ThemeAssemblerCard({
  mod,
  atomMap,
  modConflicts = 0,
  isSelected,
  isDropTarget,
  expandedKey: rawExpanded,
  onSelect,
  onOpenDrawer,
  onToggleExpandKey,
  onDragOver,
  onDragLeave,
  onDrop,
  onUnassignAtom,
}) {
  const stats = computeModuleStats(mod, atomMap);
  const flowSteps = (mod.weeklyFlow || []).flatMap((w) => w.steps || []);
  const hasFlow = flowSteps.length > 0;
  const flowDone = hasFlow
    ? flowSteps.filter((s) => (mod.completedStepIds || []).includes(s.id)).length
    : 0;
  const assignedAtoms = (mod.atomIds || []).map((id) => atomMap.get(id)).filter(Boolean);
  const subjectGroups = groupAtomsBySubject(assignedAtoms);
  const expandedKey =
    rawExpanded && rawExpanded !== 'ALL' && !subjectGroups.some(([s]) => s === rawExpanded)
      ? null
      : rawExpanded;
  const expandedAtoms = !expandedKey
    ? []
    : expandedKey === 'ALL'
      ? subjectGroups.flatMap(([, list]) => list)
      : subjectGroups.find(([s]) => s === expandedKey)?.[1] || [];

  return (
    <article
      onClick={onSelect}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`p-4 rounded-xl border transition-[border-color,background-color] duration-150 cursor-pointer flex flex-col gap-3 ${
        isDropTarget
          ? 'border-teal-500 bg-teal-50/40 ring-2 ring-teal-300'
          : isSelected
            ? 'border-teal-500 bg-white ring-1 ring-teal-200 shadow-xs'
            : 'border-[var(--border-hairline)] bg-white hover:border-[var(--border-strong)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: mod.color || '#0D9488' }}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-500">
              {mod.semester}학기 · {mod.plannedWeekStart}~{mod.plannedWeekEnd}주
            </span>
            {mod.driveFolderUrl && (
              <FolderOpen className="w-3.5 h-3.5 text-emerald-600" aria-label="산출물 폴더 연결됨" />
            )}
            {modConflicts > 0 && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-semibold">
                <AlertTriangle className="w-2.5 h-2.5" />
                역전 {modConflicts}
              </span>
            )}
          </div>
          <h3 className="text-[15px] font-bold text-slate-900 leading-snug">{mod.title}</h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {stats.totalHours}차시
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDrawer?.();
            }}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 rounded-md hover:bg-[var(--bg-subtle)] hover:text-slate-900 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3 h-3" />
            {hasFlow ? '수업 흐름' : '세부 편집'}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        {mod.drivingQuestion && (
          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
            {mod.drivingQuestion}
          </p>
        )}
        <div className="text-[11px] text-slate-500 tabular-nums leading-relaxed">
          <span>내용 {stats.atomCount} · 기준 {stats.standardIds.length}</span>
          {stats.customHours > 0 && <span> · 활동 +{stats.customHours}차시</span>}
          {hasFlow && (
            <span className="text-teal-700 font-semibold">
              {' '}· {mod.weeklyFlow.length}주 흐름({flowDone}/{flowSteps.length})
            </span>
          )}
          {mod.selCompetency && (
            <>
              <span> · </span>
              <span className="text-teal-700 font-medium">{mod.selCompetency}</span>
            </>
          )}
          {(mod.characterVirtues || []).length > 0 && (
            <span> · {mod.characterVirtues.join(', ')}</span>
          )}
        </div>
      </div>

      <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
        {assignedAtoms.length === 0 ? (
          <p className="text-[11px] text-slate-400">
            좌측 팔레트에서 내용 항목을 담거나 끌어다 놓으세요.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-1">
              {subjectGroups.map(([subj, list]) => {
                const active = expandedKey === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleExpandKey(subj);
                    }}
                    aria-expanded={active}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10.5px] font-medium tabular-nums cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-[var(--bg-subtle)] text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        active ? 'bg-white' : SUBJECT_DOT_COLOR[subj] || 'bg-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{subj}</span>
                    <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                      {list.length}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpandKey('ALL');
                }}
                aria-expanded={expandedKey === 'ALL'}
                className="ml-auto inline-flex items-center gap-0.5 px-1 py-0.5 text-[10.5px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap tabular-nums"
              >
                {expandedKey === 'ALL' ? (
                  <>접기 <ChevronUp className="w-3.5 h-3.5" /></>
                ) : (
                  <>전체 {assignedAtoms.length} <ChevronDown className="w-3.5 h-3.5" /></>
                )}
              </button>
            </div>

            {expandedKey && expandedAtoms.length > 0 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1 divide-y divide-slate-200/70 cursor-default"
              >
                {expandedAtoms.map((atom) => (
                  <div
                    key={atom.id}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      {expandedKey === 'ALL' && (
                        <SubjectDot
                          subject={atom.subject}
                          className="text-[11px] font-medium text-slate-600 shrink-0"
                        />
                      )}
                      <span className="font-medium text-slate-800 truncate">{atom.title}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                        {atom.textbookScope} · {atom.coreHours}차시
                      </span>
                      <button
                        type="button"
                        aria-label={`${atom.title} 배당 해제`}
                        onClick={() => onUnassignAtom?.(atom.id)}
                        className="p-0.5 rounded text-slate-400 hover:text-red-600 hover:bg-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </article>
  );
}
