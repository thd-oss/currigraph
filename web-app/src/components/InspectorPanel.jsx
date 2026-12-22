import React, { useMemo } from 'react';
import { AlertTriangle, BookOpen, Layers } from 'lucide-react';
import { isEdgeInConflict } from '../utils/graphLogic.js';
import InspectorConflictList from './inspector/InspectorConflictList.jsx';
import InspectorUnitTab from './inspector/InspectorUnitTab.jsx';
import InspectorThemeTab from './inspector/InspectorThemeTab.jsx';

export default function InspectorPanel({
  activeTab,
  onChangeTab,
  units,
  edges,
  standardsMap,
  conceptsMap,
  themes,
  sources,
  selectedUnitId,
  selectedEdgeId,
  checkedUnitIds,
  highlightedThemeId,
  onSelectUnit,
  onCommitUnitWeeks,
  onUpdateEdgeResolution,
  onCreateTheme,
  onDeleteTheme,
  onHighlightTheme,
  onClearCheckedUnits,
  onOpenProjectStudio,
}) {
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const selectedUnit = unitMap.get(selectedUnitId) || units[0] || null;

  const checkedUnits = useMemo(
    () => checkedUnitIds.map((id) => unitMap.get(id)).filter(Boolean),
    [checkedUnitIds, unitMap]
  );

  const activeConflicts = useMemo(
    () => edges.filter((e) => isEdgeInConflict(e, unitMap)),
    [edges, unitMap]
  );

  const resolvedOrValidRequires = useMemo(
    () => edges.filter((e) => e.type === 'REQUIRES' && !isEdgeInConflict(e, unitMap)),
    [edges, unitMap]
  );

  return (
    <aside className="w-full lg:w-[390px] shrink-0 bg-white border border-[var(--border-hairline)] rounded-xl flex flex-col h-full overflow-hidden">
      <div className="grid grid-cols-3 border-b border-[var(--border-hairline)] bg-slate-50 text-xs font-semibold shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab('CONFLICTS')}
          className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'CONFLICTS'
              ? 'border-slate-900 text-slate-900 bg-white'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
          <span>위계 점검</span>
          <span className="text-[11px] font-semibold tabular-nums text-red-700">
            {activeConflicts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('UNIT')}
          className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'UNIT'
              ? 'border-slate-900 text-slate-900 bg-white'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-slate-500" />
          <span>단원 상세</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('THEME')}
          className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'THEME'
              ? 'border-slate-900 text-slate-900 bg-white'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-teal-600" />
          <span>통합 빌더</span>
          {checkedUnitIds.length > 0 && (
            <span className="text-[11px] font-semibold tabular-nums text-teal-700">
              {checkedUnitIds.length}
            </span>
          )}
        </button>
      </div>

      <div className="scroll-pane flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === 'CONFLICTS' && (
          <InspectorConflictList
            activeConflicts={activeConflicts}
            resolvedOrValidRequires={resolvedOrValidRequires}
            unitMap={unitMap}
            conceptsMap={conceptsMap}
            selectedEdgeId={selectedEdgeId}
            onCommitUnitWeeks={onCommitUnitWeeks}
            onUpdateEdgeResolution={onUpdateEdgeResolution}
          />
        )}

        {activeTab === 'UNIT' && (
          <InspectorUnitTab
            selectedUnit={selectedUnit}
            standardsMap={standardsMap}
            sources={sources}
            onCommitUnitWeeks={onCommitUnitWeeks}
          />
        )}

        {activeTab === 'THEME' && (
          <InspectorThemeTab
            checkedUnits={checkedUnits}
            checkedUnitIds={checkedUnitIds}
            standardsMap={standardsMap}
            themes={themes}
            highlightedThemeId={highlightedThemeId}
            onSelectUnit={onSelectUnit}
            onCreateTheme={onCreateTheme}
            onDeleteTheme={onDeleteTheme}
            onHighlightTheme={onHighlightTheme}
            onClearCheckedUnits={onClearCheckedUnits}
            onOpenProjectStudio={onOpenProjectStudio}
          />
        )}
      </div>
    </aside>
  );
}
