import React, { useMemo, useState } from 'react';
import { Plus, LayoutTemplate, Eraser } from 'lucide-react';
import { SEMESTER_RANGES } from '../utils/graphLogic.js';
import { ATOM_DRAG_MIME } from './AtomPalette.jsx';
import OverflowMenu from './ui/OverflowMenu.jsx';
import ThemeAssemblerCard from './ThemeAssemblerCard.jsx';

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
  const [expandedByModule, setExpandedByModule] = useState({});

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
    if (atomId && atomMap.has(atomId)) onDropAtom?.(atomId, moduleId);
  };

  const toggleExpandKey = (moduleId, key) => {
    setExpandedByModule((prev) => ({
      ...prev,
      [moduleId]: prev[moduleId] === key ? null : key,
    }));
  };

  return (
    <section className="flex-1 min-w-0 min-h-[420px] lg:min-h-0 lg:h-full flex flex-col bg-white border border-[var(--border-hairline)] rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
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

      <div className="scroll-pane flex-1 overflow-y-auto p-4 bg-[var(--bg-canvas)]/50">
        {visibleModules.length === 0 ? (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center p-8 border border-dashed border-slate-300 rounded-xl bg-white text-center space-y-3">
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
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 items-start">
            {visibleModules.map((mod) => (
              <ThemeAssemblerCard
                key={mod.id}
                mod={mod}
                atomMap={atomMap}
                modConflicts={conflictCountByModule.get(mod.id) || 0}
                isSelected={activeModuleId === mod.id}
                isDropTarget={dragOverId === mod.id}
                expandedKey={expandedByModule[mod.id] || null}
                onSelect={() => onSelectModule?.(mod.id)}
                onOpenDrawer={() => onOpenModuleDrawer?.(mod.id)}
                onToggleExpandKey={(key) => toggleExpandKey(mod.id, key)}
                onDragOver={(e) => handleDragOver(e, mod.id)}
                onDragLeave={() => setDragOverId((prev) => (prev === mod.id ? null : prev))}
                onDrop={(e) => handleDrop(e, mod.id)}
                onUnassignAtom={onUnassignAtom}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
