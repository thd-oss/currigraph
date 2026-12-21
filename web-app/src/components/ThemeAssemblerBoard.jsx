import React, { useMemo, useState } from 'react';
import { Plus, LayoutTemplate, Eraser, FolderOpen, AlertTriangle, SlidersHorizontal, X } from 'lucide-react';
import { SUBJECT_BADGE_STYLE, SEMESTER_RANGES } from '../utils/graphLogic.js';
import { computeModuleStats } from '../utils/advancedEngine.js';
import { ATOM_DRAG_MIME } from './AtomPalette.jsx';
import OverflowMenu from './ui/OverflowMenu.jsx';

const SEMESTER_TABS = ['ALL', 'S1', 'S2'];

export default function ThemeAssemblerBoard({
  modules = [],
  presets = [],
  atomMap,
  conflicts = [],
  activeModuleId,
  semesterMode,
  onChangeSemesterMode,
  onSelectModule,
  onOpenModuleDrawer,
  onCreateModule,
  onLoadPreset,
  onClearModules,
  onDropAtom,
  onUnassignAtom,
}) {
  const [dragOverId, setDragOverId] = useState(null);

  const conflictCountByModule = useMemo(() => {
    const map = new Map();
    for (const c of conflicts) {
      if (c.targetModuleId) map.set(c.targetModuleId, (map.get(c.targetModuleId) || 0) + 1);
      if (c.prereqModuleId) map.set(c.prereqModuleId, (map.get(c.prereqModuleId) || 0) + 1);
    }
    return map;
  }, [conflicts]);

  const visibleModules = useMemo(() => {
    const sorted = [...modules].sort(
      (a, b) => (Number(a.plannedWeekStart) || 1) - (Number(b.plannedWeekStart) || 1)
    );
    if (semesterMode === 'S1') return sorted.filter((m) => Number(m.semester) === 1);
    if (semesterMode === 'S2') return sorted.filter((m) => Number(m.semester) === 2);
    return sorted;
  }, [modules, semesterMode]);

  const handleDragOver = (e, moduleId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== moduleId) setDragOverId(moduleId);
  };

  const handleDrop = (e, moduleId) => {
    e.preventDefault();
    setDragOverId(null);
    const atomId =
      e.dataTransfer.getData(ATOM_DRAG_MIME) || e.dataTransfer.getData('text/plain');
    if (atomId && atomMap.has(atomId)) {
      onDropAtom?.(atomId, moduleId);
    }
  };

  return (
    <section className="flex-1 min-w-0 min-h-[420px] lg:min-h-0 lg:h-full flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="inline-flex p-0.5 bg-slate-200/75 rounded-lg text-xs font-semibold">
          {SEMESTER_TABS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeSemesterMode(key)}
              className={`px-2.5 py-1 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                semesterMode === key
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {SEMESTER_RANGES[key].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <OverflowMenu
            ariaLabel="주제 보드 옵션"
            items={[
              ...(presets.length
                ? presets.map((p) => ({
                    id: p.id,
                    label: p.label,
                    icon: LayoutTemplate,
                    onClick: () => onLoadPreset?.(p),
                  }))
                : [{ id: 'templates', label: '8대 주제 예시안 불러오기', icon: LayoutTemplate, onClick: () => onLoadPreset?.(null) }]),
              { id: 'clear', label: '백지 시작 (0개 주제)', icon: Eraser, destructive: true, dividerBefore: true, onClick: onClearModules },
            ]}
          />
          <button
            type="button"
            onClick={() => onCreateModule?.(semesterMode === 'S2' ? 2 : 1)}
            className="cg-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--accent-solid)] rounded-lg hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            새 주제 만들기
          </button>
        </div>
      </div>

      <div className="scroll-pane flex-1 overflow-y-auto p-4">
        {visibleModules.length === 0 ? (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center p-8 border border-dashed border-slate-300 rounded-xl bg-slate-50/50 text-center space-y-3">
            <div className="text-sm font-bold text-slate-800">구성된 주제가 없습니다.</div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onCreateModule?.(semesterMode === 'S2' ? 2 : 1)}
                className="cg-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--accent-solid)] rounded-lg hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                새 주제 만들기
              </button>
              {(presets.length ? presets : [{ id: 'default', label: '8대 주제 예시안 불러오기' }]).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onLoadPreset?.(p.id === 'default' ? null : p)}
                  className="cg-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <LayoutTemplate className="w-3.5 h-3.5 text-teal-600" />
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {visibleModules.map((mod) => {
              const stats = computeModuleStats(mod, atomMap);
              const isSelected = activeModuleId === mod.id;
              const isDropTarget = dragOverId === mod.id;
              const modConflicts = conflictCountByModule.get(mod.id) || 0;
              const assignedAtoms = (mod.atomIds || []).map((id) => atomMap.get(id)).filter(Boolean);

              return (
                <article
                  key={mod.id}
                  onClick={() => onSelectModule?.(mod.id)}
                  onDragOver={(e) => handleDragOver(e, mod.id)}
                  onDragLeave={() => setDragOverId((prev) => (prev === mod.id ? null : prev))}
                  onDrop={(e) => handleDrop(e, mod.id)}
                  className={`p-4 rounded-xl border transition-[border-color,background-color] duration-150 cursor-pointer flex flex-col gap-3 ${
                    isDropTarget
                      ? 'border-teal-500 bg-teal-50/50 ring-2 ring-teal-300'
                      : isSelected
                        ? 'border-teal-500 bg-white ring-1 ring-teal-200 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: mod.color || '#0D9488' }}
                        />
                        <span className="font-semibold text-slate-600">
                          {mod.semester}학기 · {mod.plannedWeekStart}~{mod.plannedWeekEnd}주
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                          {stats.totalHours}차시
                        </span>
                        {mod.driveFolderUrl && (
                          <FolderOpen className="w-3.5 h-3.5 text-emerald-600" aria-label="산출물 폴더 연결됨" />
                        )}
                        {modConflicts > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            역전 {modConflicts}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">{mod.title}</h3>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenModuleDrawer?.(mod.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer shrink-0"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      세부 편집
                    </button>
                  </div>

                  {mod.drivingQuestion && (
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {mod.drivingQuestion}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                    <span className="text-slate-500">
                      원자 {stats.atomCount}개 · 성취기준 {stats.standardIds.length}개
                      {stats.customHours > 0 ? ` · 활동 +${stats.customHours}차시` : ''}
                    </span>
                    {mod.selCompetency && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-teal-800 text-[10px] font-semibold">
                        {mod.selCompetency}
                      </span>
                    )}
                    {(mod.characterVirtues || []).length > 0 && (
                      <span className="text-[10px] font-medium text-slate-500">
                        · {mod.characterVirtues.join(' ')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 min-h-[34px]">
                    {assignedAtoms.length === 0 ? (
                      <span className="text-[11px] text-slate-400">
                        좌측 팔레트에서 내용 카드를 담거나 끌어다 놓으세요.
                      </span>
                    ) : (
                      assignedAtoms.map((atom) => (
                        <span
                          key={atom.id}
                          className={`inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 text-[11px] font-medium rounded-md border ${
                            SUBJECT_BADGE_STYLE[atom.subject] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <span className="max-w-[170px] truncate">{atom.title}</span>
                          <button
                            type="button"
                            aria-label={`${atom.title} 배당 해제`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnassignAtom?.(atom.id);
                            }}
                            className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
