import React, { useMemo, useState } from 'react';
import { Search, Plus, GripVertical } from 'lucide-react';
import { SUBJECTS, SUBJECT_DOT_COLOR } from '../utils/graphLogic.js';
import SubjectDot from './ui/SubjectDot.jsx';

export const ATOM_DRAG_MIME = 'text/currigraph-atom-id';

export default function AtomPalette({
  atomRows = [],
  activeModule,
  onAssignAtom,
}) {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('전체');
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const availableSubjects = useMemo(() => {
    const present = new Set(atomRows.map((a) => a.subject));
    return ['전체', ...SUBJECTS.filter((s) => present.has(s))];
  }, [atomRows]);

  const unassignedCount = useMemo(
    () => atomRows.filter((a) => a.status === '미배당').length,
    [atomRows]
  );

  const filteredAtoms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return atomRows.filter((atom) => {
      if (subjectFilter !== '전체' && atom.subject !== subjectFilter) return false;
      if (onlyUnassigned && atom.status !== '미배당') return false;
      if (!q) return true;
      return (
        String(atom.title || '').toLowerCase().includes(q) ||
        String(atom.knowledgeScope || '').toLowerCase().includes(q) ||
        String(atom.textbookScope || '').toLowerCase().includes(q) ||
        String(atom.domain || '').toLowerCase().includes(q) ||
        (atom.standardIds || []).some((id) => id.toLowerCase().includes(q)) ||
        (atom.themeTags || []).some((t) => String(t).toLowerCase().includes(q))
      );
    });
  }, [atomRows, subjectFilter, onlyUnassigned, query]);

  const shouldGroupBySubject = subjectFilter === '전체' && query.trim() === '';

  const groupedAtoms = useMemo(() => {
    if (!shouldGroupBySubject) return null;
    const map = new Map();
    for (const atom of filteredAtoms) {
      if (!map.has(atom.subject)) map.set(atom.subject, []);
      map.get(atom.subject).push(atom);
    }
    const groups = [];
    for (const subj of SUBJECTS) {
      if (map.has(subj)) {
        groups.push({ subject: subj, items: map.get(subj) });
        map.delete(subj);
      }
    }
    for (const [subject, items] of map.entries()) {
      groups.push({ subject, items });
    }
    return groups;
  }, [filteredAtoms, shouldGroupBySubject]);

  const handleDragStart = (e, atomId) => {
    e.dataTransfer.setData(ATOM_DRAG_MIME, atomId);
    e.dataTransfer.setData('text/plain', atomId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const renderAtomRow = (atom, showSubjectDot) => {
    const isAssigned = atom.status === '배당';
    const inActive = Boolean(activeModule && atom.assignedModuleId === activeModule.id);

    return (
      <div
        key={atom.id}
        draggable
        onDragStart={(e) => handleDragStart(e, atom.id)}
        className={`px-3 py-2.5 text-xs transition-colors cursor-grab active:cursor-grabbing ${
          inActive
            ? 'bg-teal-50/40 border-l-2 border-l-[var(--accent-solid)]'
            : 'bg-white hover:bg-slate-50/80'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
          {showSubjectDot && (
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${SUBJECT_DOT_COLOR[atom.subject] || 'bg-slate-400'}`}
              title={atom.subject}
              aria-hidden="true"
            />
          )}
          <span className="font-semibold text-[12.5px] text-slate-900 truncate flex-1 min-w-0">
            {atom.title}
          </span>
          {inActive ? (
            <span className="text-[10px] text-teal-700 font-semibold shrink-0">
              배당됨
            </span>
          ) : !isAssigned ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden="true" />
              미배당
            </span>
          ) : null}
          {activeModule && !inActive && (
            <button
              type="button"
              onClick={() => onAssignAtom?.(atom.id, activeModule.id)}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-semibold text-teal-700 rounded hover:bg-teal-50 cursor-pointer shrink-0"
            >
              <Plus className="w-3 h-3" />
              {isAssigned ? '이동' : '담기'}
            </button>
          )}
        </div>
        <div className="pl-5 mt-0.5 text-[11px] text-slate-500 truncate tabular-nums">
          <span>{atom.textbookScope}</span>
          <span> · {atom.coreHours}차시</span>
          {isAssigned && !inActive && (
            <span className="text-slate-400"> · {atom.assignedModuleTitle}</span>
          )}
          {!isAssigned && atom.knowledgeScope && <span> · {atom.knowledgeScope}</span>}
        </div>
      </div>
    );
  };

  return (
    <aside className="w-full lg:w-[356px] h-[52dvh] lg:h-full flex flex-col bg-white border border-[var(--border-hairline)] rounded-xl overflow-hidden shrink-0">
      <div className="px-3.5 py-3 bg-slate-50 border-b border-[var(--border-hairline)] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-slate-900">내용·범위 팔레트</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {filteredAtoms.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyUnassigned((v) => !v)}
            className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border cursor-pointer tabular-nums transition-colors ${
              onlyUnassigned
                ? 'bg-red-600 text-white border-red-600'
                : unassignedCount > 0
                  ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                  : 'bg-white text-slate-500 border-[var(--border-hairline)] hover:bg-slate-100'
            }`}
          >
            미배당 {unassignedCount}
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="내용·쪽수·성취기준 검색"
            aria-label="내용 원자 검색"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[var(--border-hairline)] rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {availableSubjects.map((subj) => {
            const active = subjectFilter === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                {subj !== '전체' && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      active ? 'bg-white' : SUBJECT_DOT_COLOR[subj] || 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {subj}
              </button>
            );
          })}
        </div>
      </div>

      {activeModule && (
        <div className="px-3.5 py-1.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] border-l-2 border-l-[var(--accent-solid)] flex items-center justify-between gap-2 text-[11px] shrink-0">
          <span className="text-slate-600 truncate">
            배당 대상: <strong className="text-slate-900">{activeModule.title}</strong>
          </span>
          <span className="text-slate-500 font-medium tabular-nums shrink-0">
            {activeModule.plannedWeekStart}~{activeModule.plannedWeekEnd}주
          </span>
        </div>
      )}

      <div className="scroll-pane flex-1 overflow-y-auto">
        {filteredAtoms.length === 0 ? (
          <div className="m-3 p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
            조건에 맞는 내용 항목이 없습니다.
          </div>
        ) : groupedAtoms ? (
          <div>
            {groupedAtoms.map((group) => (
              <div key={group.subject}>
                <div className="sticky top-0 z-10 px-3.5 py-1.5 bg-slate-50/95 border-y border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-700 backdrop-blur-xs">
                  <SubjectDot subject={group.subject} />
                  <span className="text-slate-400 font-medium tabular-nums">{group.items.length}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.items.map((atom) => renderAtomRow(atom, false))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredAtoms.map((atom) => renderAtomRow(atom, true))}
          </div>
        )}
      </div>
    </aside>
  );
}
