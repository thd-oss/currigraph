import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { GitBranch, Network, FolderOpen, HardDriveDownload, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';
import SwimlaneTimeline from './components/SwimlaneTimeline.jsx';
import ConceptNetworkView from './components/ConceptNetworkView.jsx';
import ResourcesView from './components/ResourcesView.jsx';
import InspectorPanel from './components/InspectorPanel.jsx';
import { TOTAL_WEEKS, isEdgeInConflict } from './utils/graphLogic.js';
import {
  IS_STATIC_MODE,
  loadWorkspaceData,
  saveWorkspaceFile,
  clearStaticOverrides,
} from './utils/dataStore.js';

export default function App() {
  const [data, setData] = useState({
    standards: [], concepts: [], units: [], edges: [], themes: [], sources: null,
  });
  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [hasLocalOverrides, setHasLocalOverrides] = useState(false);
  const [syncStatus, setSyncStatus] = useState(IS_STATIC_MODE ? '브라우저 저장' : '저장됨');

  const [activeView, setActiveView] = useState('NETWORK');
  const [inspectorTab, setInspectorTab] = useState('CONFLICTS');

  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [checkedUnitIds, setCheckedUnitIds] = useState([]);
  const [highlightedThemeId, setHighlightedThemeId] = useState(null);

  const commitData = useCallback((nextData) => {
    dataRef.current = nextData;
    setData(nextData);
  }, []);

  const fetchAllData = useCallback(async () => {
    try {
      const result = await loadWorkspaceData();
      commitData(result.data);
      setHasLocalOverrides(result.hasLocalOverrides);
      setLoading(false);
    } catch (err) {
      setSyncStatus(`로드 오류: ${err.message}`);
      setLoading(false);
    }
  }, [commitData]);

  useEffect(() => {
    fetchAllData();
    if (!IS_STATIC_MODE && import.meta.hot) {
      const handleExternalUpdate = () => {
        setSyncStatus('저장됨');
        fetchAllData();
      };
      import.meta.hot.on('currigraph:data-updated', handleExternalUpdate);
      return () => {
        import.meta.hot.off('currigraph:data-updated', handleExternalUpdate);
      };
    }
    return undefined;
  }, [fetchAllData]);

  const saveFile = useCallback(async (fileName, payload) => {
    setSyncStatus('저장 중...');
    try {
      await saveWorkspaceFile(fileName, payload);
      if (IS_STATIC_MODE) setHasLocalOverrides(true);
      setSyncStatus(IS_STATIC_MODE ? '브라우저 저장됨' : '저장됨');
    } catch (err) {
      setSyncStatus(`저장 실패: ${err.message}`);
    }
  }, []);

  const handleResetOverrides = useCallback(async () => {
    if (!window.confirm('이 브라우저에서 수정한 일정을 기본값으로 되돌릴까요?')) return;
    try {
      const result = await clearStaticOverrides();
      commitData(result.data);
      setHasLocalOverrides(false);
      setSyncStatus('브라우저 저장');
    } catch (err) {
      setSyncStatus(`초기화 실패: ${err.message}`);
    }
  }, [commitData]);

  const standardsMap = useMemo(
    () => new Map(data.standards.map((s) => [s.id, s])),
    [data.standards]
  );
  const conceptsMap = useMemo(
    () => new Map(data.concepts.map((c) => [c.id, c])),
    [data.concepts]
  );
  const unitMap = useMemo(() => new Map(data.units.map((u) => [u.id, u])), [data.units]);

  const metrics = useMemo(() => {
    let conflicts = 0;
    let bridgedOrIgnored = 0;
    for (const e of data.edges) {
      if (isEdgeInConflict(e, unitMap)) conflicts += 1;
      else if (
        e.type === 'REQUIRES' &&
        (e.resolution?.mode === 'bridged' || e.resolution?.mode === 'ignored')
      ) {
        bridgedOrIgnored += 1;
      }
    }
    const savedHours = data.themes.reduce((sum, t) => sum + (t.savedHours || 0), 0);
    return { conflicts, bridgedOrIgnored, themeCount: data.themes.length, savedHours };
  }, [data.edges, data.themes, unitMap]);

  const handlePreviewUnitWeeks = useCallback(
    (unitId, startWeek, endWeek) => {
      const prev = dataRef.current;
      const nextUnits = prev.units.map((u) =>
        u.id === unitId ? { ...u, plannedWeekStart: startWeek, plannedWeekEnd: endWeek } : u
      );
      commitData({ ...prev, units: nextUnits });
    },
    [commitData]
  );

  const handleCommitUnitWeeks = useCallback(
    (unitId, startWeek, endWeek) => {
      const prev = dataRef.current;
      const nextUnits = prev.units.map((u) =>
        u.id === unitId ? { ...u, plannedWeekStart: startWeek, plannedWeekEnd: endWeek } : u
      );
      commitData({ ...prev, units: nextUnits });
      saveFile('units', nextUnits);
    },
    [commitData, saveFile]
  );

  const handleUpdateEdgeResolution = useCallback(
    (edgeId, mode, bridgeMemo) => {
      const prev = dataRef.current;
      const nextEdges = prev.edges.map((e) =>
        e.id === edgeId ? { ...e, resolution: { mode, bridgeMemo } } : e
      );
      commitData({ ...prev, edges: nextEdges });
      saveFile('edges', nextEdges);
    },
    [commitData, saveFile]
  );

  const handleCreateTheme = useCallback(
    (newTheme, alignUnitWeeks) => {
      const prev = dataRef.current;
      const nextThemes = [...prev.themes, newTheme];
      let nextUnits = prev.units;
      if (alignUnitWeeks) {
        nextUnits = prev.units.map((u) => {
          if (!newTheme.unitIds.includes(u.id)) return u;
          const span = u.plannedWeekEnd - u.plannedWeekStart;
          const nextStart = newTheme.plannedWeekStart;
          const nextEnd = Math.min(TOTAL_WEEKS, nextStart + span);
          return { ...u, plannedWeekStart: nextStart, plannedWeekEnd: nextEnd };
        });
      }
      commitData({ ...prev, themes: nextThemes, units: nextUnits });
      saveFile('themes', nextThemes);
      if (alignUnitWeeks) {
        saveFile('units', nextUnits);
      }
      setCheckedUnitIds([]);
      setHighlightedThemeId(newTheme.id);
    },
    [commitData, saveFile]
  );

  const handleDeleteTheme = useCallback(
    (themeId) => {
      const prev = dataRef.current;
      const nextThemes = prev.themes.filter((t) => t.id !== themeId);
      commitData({ ...prev, themes: nextThemes });
      saveFile('themes', nextThemes);
      if (highlightedThemeId === themeId) setHighlightedThemeId(null);
    },
    [commitData, saveFile, highlightedThemeId]
  );

  const handleToggleCheckUnit = useCallback((unitId) => {
    setCheckedUnitIds((prev) => {
      const next = prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId];
      if (next.length >= 2) setInspectorTab('THEME');
      return next;
    });
  }, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center text-sm text-slate-500">
        교육과정 데이터를 불러오는 중...
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      <header className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900">CurriGraph</h1>
              <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-600 rounded-md">
                3학년
              </span>
            </div>
            <p className="text-xs text-slate-500">
              교과 간 선수 학습 위계 점검 및 주제 중심 통합 설계
            </p>
          </div>

          <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-200 text-xs tabular-nums">
            {metrics.conflicts > 0 ? (
              <button
                type="button"
                onClick={() => setInspectorTab('CONFLICTS')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold bg-red-50 text-red-700 border border-red-200 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                위계 역전 {metrics.conflicts}건
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                위계 충돌 없음
              </span>
            )}

            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium">
              브릿지·예외 {metrics.bridgedOrIgnored}건
            </span>

            <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-medium">
              통합 블록 {metrics.themeCount}개 · -{metrics.savedHours}차시 절감
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveView('NETWORK')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                activeView === 'NETWORK'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              3D 개념 관계망
            </button>
            <button
              type="button"
              onClick={() => setActiveView('TIMELINE')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                activeView === 'TIMELINE'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              34주 타임라인
            </button>
            <button
              type="button"
              onClick={() => setActiveView('RESOURCES')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                activeView === 'RESOURCES'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              원문·교과서
            </button>
          </div>

          <div className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-md">
            <HardDriveDownload className="w-3.5 h-3.5 text-emerald-600" />
            <span>{syncStatus}</span>
            {IS_STATIC_MODE && hasLocalOverrides && (
              <button
                type="button"
                onClick={handleResetOverrides}
                className="ml-1 pl-1.5 border-l border-slate-200 inline-flex items-center gap-0.5 text-slate-600 hover:text-red-700 font-medium cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                초기화
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
        <div className="flex-1 min-w-0 h-full">
          {activeView === 'TIMELINE' ? (
            <SwimlaneTimeline
              units={data.units}
              edges={data.edges}
              conceptsMap={conceptsMap}
              themes={data.themes}
              selectedUnitId={selectedUnitId}
              selectedEdgeId={selectedEdgeId}
              checkedUnitIds={checkedUnitIds}
              highlightedThemeId={highlightedThemeId}
              onSelectUnit={(uid) => {
                setSelectedUnitId(uid);
                setInspectorTab('UNIT');
              }}
              onSelectEdge={(eid) => {
                setSelectedEdgeId(eid);
                setInspectorTab('CONFLICTS');
              }}
              onToggleCheckUnit={handleToggleCheckUnit}
              onPreviewUnitWeeks={handlePreviewUnitWeeks}
              onCommitUnitWeeks={handleCommitUnitWeeks}
            />
          ) : activeView === 'NETWORK' ? (
            <ConceptNetworkView
              units={data.units}
              concepts={data.concepts}
              edges={data.edges}
              themes={data.themes}
              selectedUnitId={selectedUnitId}
              selectedEdgeId={selectedEdgeId}
              onSelectUnit={(uid) => {
                setSelectedUnitId(uid);
                setInspectorTab('UNIT');
              }}
              onSelectEdge={(eid) => {
                setSelectedEdgeId(eid);
                setInspectorTab('CONFLICTS');
              }}
              onBatchCheckUnits={(unitIds) => {
                setCheckedUnitIds(unitIds);
                setInspectorTab('THEME');
              }}
            />
          ) : (
            <ResourcesView sources={data.sources} standards={data.standards} />
          )}
        </div>

        <InspectorPanel
          activeTab={inspectorTab}
          onChangeTab={setInspectorTab}
          units={data.units}
          edges={data.edges}
          standardsMap={standardsMap}
          conceptsMap={conceptsMap}
          themes={data.themes}
          sources={data.sources}
          selectedUnitId={selectedUnitId}
          selectedEdgeId={selectedEdgeId}
          checkedUnitIds={checkedUnitIds}
          highlightedThemeId={highlightedThemeId}
          onSelectUnit={(uid) => {
            setSelectedUnitId(uid);
            setInspectorTab('UNIT');
          }}
          onCommitUnitWeeks={handleCommitUnitWeeks}
          onUpdateEdgeResolution={handleUpdateEdgeResolution}
          onCreateTheme={handleCreateTheme}
          onDeleteTheme={handleDeleteTheme}
          onHighlightTheme={setHighlightedThemeId}
          onClearCheckedUnits={() => setCheckedUnitIds([])}
        />
      </main>
    </div>
  );
}
