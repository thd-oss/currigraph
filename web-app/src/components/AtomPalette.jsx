import React, { useMemo, useState } from 'react';
import { Search, Plus, CheckCircle2, GripVertical } from 'lucide-react';
import { SUBJECT_BADGE_STYLE, SUBJECTS } from '../utils/graphLogic.js';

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

  const handleDragStart = (e, atomId) => {
    e.dataTransfer.setData(ATOM_DRAG_MIME, atomId);
    e.dataTransfer.setData('text/plain', atomId);
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="w-full lg:w-[360px] h-[52dvh] lg:h-full flex flex-col bg-white border border-[var(--border-hairline)] rounded-xl overflow-hidden shrink-0">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">내용·범위 팔레트</h2>
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-slate-200/80 text-slate-700 tabular-nums">
              {filteredAtoms.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyUnassigned((v) => !v)}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border cursor-pointer tabular-nums transition-colors ${
              onlyUnassigned
                ? 'bg-red-600 text-white border-red-600'
                : unassignedCount > 0
                  ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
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
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {availableSubjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSubjectFilter(subj)}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border cursor-pointer transition-colors ${
                subjectFilter === subj
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>

        {activeModule && (
          <div className="px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-teal-800 font-medium truncate">
              배당 대상: <strong className="text-teal-950">{activeModule.title}</strong>
            </span>
            <span className="text-teal-700 font-semibold tabular-nums shrink-0">
              {activeModule.plannedWeekStart}~{activeModule.plannedWeekEnd}주
            </span>
          </div>
        )}
      </div>

      <div className="scroll-pane flex-1 overflow-y-auto p-3 space-y-2">
        {filteredAtoms.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
            조건에 맞는 내용 카드가 없습니다.
          </div>
        ) : (
          filteredAtoms.map((atom) => {
            const isAssigned = atom.status === '배당';
            const inActive = Boolean(activeModule && atom.assignedModuleId === activeModule.id);
            return (
              <div
                key={atom.id}
                draggable
                onDragStart={(e) => handleDragStart(e, atom.id)}
                className={`p-3 rounded-xl border text-xs transition-colors cursor-grab active:cursor-grabbing ${
                  inActive
                    ? 'bg-teal-50/40 border-teal-300'
                    : isAssigned
                      ? 'bg-slate-50/70 border-slate-200'
                      : 'bg-white border-slate-200 hover:border-teal-400 hover:shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${
                        SUBJECT_BADGE_STYLE[atom.subject] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {atom.subject}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
                      {atom.coreHours}차시
                    </span>
                  </div>
                  {isAssigned ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 max-w-[140px] truncate shrink-0">
                      <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{atom.assignedModuleTitle}</span>
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-red-50 text-red-700 border border-red-200 shrink-0">
                      미배당
                    </span>
                  )}
                </div>

                <div className="mt-1.5 font-bold text-slate-900 leading-snug">{atom.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                  {atom.knowledgeScope}
                </div>

                <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-1.5 text-[10px] text-slate-500 tabular-nums">
                    <span className="truncate">{atom.textbookScope}</span>
                    {(atom.standardIds || []).length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium shrink-0">
                        기준 {atom.standardIds.length}
                      </span>
                    )}
                  </div>
                  {activeModule && !inActive && (
                    <button
                      type="button"
                      onClick={() => onAssignAtom?.(atom.id, activeModule.id)}
                      className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      {isAssigned ? '이동' : '담기'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
