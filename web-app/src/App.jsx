import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  GitBranch, Network, FolderOpen, ClipboardCheck, Cloud, HardDrive, Database,
  CheckCircle2, AlertTriangle, RotateCcw, Puzzle,
} from 'lucide-react';
import SwimlaneTimeline from './components/SwimlaneTimeline.jsx';
import ConceptNetworkView from './components/ConceptNetworkView.jsx';
import CoverageAuditView from './components/CoverageAuditView.jsx';
import ResourcesView from './components/ResourcesView.jsx';
import InspectorPanel from './components/InspectorPanel.jsx';
import RecommendationDrawer from './components/RecommendationDrawer.jsx';
import ProjectLessonStudio from './components/ProjectLessonStudio.jsx';
import DriveSyncDialog from './components/DriveSyncDialog.jsx';
import AdvancedWorkspace from './components/AdvancedWorkspace.jsx';
import ConfirmDialog from './components/ui/ConfirmDialog.jsx';
import { TOTAL_WEEKS, isEdgeInConflict } from './utils/graphLogic.js';
import { SEMESTER_SPLIT_WEEK, buildDefaultScheduleForTheme, recalculateThemeHours } from './utils/coverageEngine.js';
import { computeAdvancedAudit } from './utils/advancedEngine.js';
import {
  IS_STATIC_MODE, loadWorkspaceData, saveWorkspaceFile, clearStaticOverrides,
  consumeConnectHashFromUrl, setBridgeConfig, clearBridgeConfig, testBridgeConnection,
  pullAllFromSheets, syncAllToSheets, createProjectDriveFolder, listProjectDriveFiles,
} from './utils/dataStore.js';

const STD_NAV_ITEMS = [{ id: 'NETWORK', label: '3D 관계망', Icon: Network }, { id: 'BOARD', label: '학기 보드', Icon: GitBranch }, { id: 'AUDIT', label: '누락 점검', Icon: ClipboardCheck }, { id: 'RESOURCES', label: '기준·원문', Icon: FolderOpen }];
const ADV_NAV_ITEMS = [{ id: 'ADV_ASSEMBLE', label: '해체 조립', Icon: Puzzle }, { id: 'ADV_AUDIT', label: '누락 점검', Icon: ClipboardCheck }, { id: 'RESOURCES', label: '기준·원문', Icon: FolderOpen }];
const SYNC_ICON = { bridge: { Icon: Cloud, color: 'text-emerald-600' }, 'local-api': { Icon: HardDrive, color: 'text-slate-600' }, snapshot: { Icon: Database, color: 'text-amber-600' }, 'snapshot-override': { Icon: Database, color: 'text-amber-600' } };
const EMPTY_DATA = { standards: [], concepts: [], units: [], edges: [], themes: [], recommendations: [], content_atoms: [], advanced_modules: [], advanced_templates: [], advanced_presets: [], sources: null };

function buildAdoptedTheme(rec, curUnitMap) {
  const start = rec.recommendedWeekStart ?? rec.plannedWeekStart ?? 1;
  const end = rec.recommendedWeekEnd ?? rec.plannedWeekEnd ?? Math.min(TOTAL_WEEKS, start + 2);
  const draft = {
    id: `THEME_${Date.now()}`,
    semester: rec.semester ?? (start <= SEMESTER_SPLIT_WEEK ? 1 : 2),
    title: rec.title,
    drivingQuestion: rec.drivingQuestion || '',
    plannedWeekStart: start,
    plannedWeekEnd: Math.max(start, end),
    unitIds: [...(rec.unitIds || [])],
    sequenceMemo: rec.rationale || '',
    color: rec.color || '#0D9488',
    driveFolderId: null,
    driveFolderUrl: null,
    sourceRecommendationId: rec.id,
    omittedLessonIds: [],
  };
  draft.integratedSchedule = buildDefaultScheduleForTheme(draft, curUnitMap);
  draft.savedHours = recalculateThemeHours(draft, curUnitMap).savedHours;
  return draft;
}

export default function App() {
  const [data, setData] = useState(EMPTY_DATA);
  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [hasLocalOverrides, setHasLocalOverrides] = useState(false);
  const [syncSource, setSyncSource] = useState(IS_STATIC_MODE ? 'snapshot' : 'local-api');
  const [syncStatus, setSyncStatus] = useState(IS_STATIC_MODE ? '브라우저 저장' : '저장됨');

  const [appMode, setAppMode] = useState('STANDARD');
  const [activeView, setActiveView] = useState('NETWORK');
  const [inspectorTab, setInspectorTab] = useState('CONFLICTS');
  const [semesterMode, setSemesterMode] = useState('S1');
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [checkedUnitIds, setCheckedUnitIds] = useState([]);
  const [highlightedThemeId, setHighlightedThemeId] = useState(null);
  const [previewUnitIds, setPreviewUnitIds] = useState([]);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [studioThemeId, setStudioThemeId] = useState(null);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const commitData = useCallback((nextData) => { dataRef.current = nextData; setData(nextData); }, []);

  const applyLoaded = useCallback((result) => {
    commitData(result.data);
    setHasLocalOverrides(Boolean(result.hasLocalOverrides));
    const nextSource = result.syncSource || (IS_STATIC_MODE ? 'snapshot' : 'local-api');
    setSyncSource(nextSource);
    setSyncStatus(nextSource === 'bridge' ? '시트 연결됨' : IS_STATIC_MODE ? '브라우저 저장' : '저장됨');
  }, [commitData]);

  const fetchAllData = useCallback(async () => {
    try { applyLoaded(await loadWorkspaceData()); }
    catch (err) { setSyncStatus(`로드 오류: ${err.message}`); }
    finally { setLoading(false); }
  }, [applyLoaded]);

  useEffect(() => {
    consumeConnectHashFromUrl();
    fetchAllData();
    if (!IS_STATIC_MODE && import.meta.hot) {
      const onExternal = () => fetchAllData();
      import.meta.hot.on('currigraph:data-updated', onExternal);
      return () => import.meta.hot.off('currigraph:data-updated', onExternal);
    }
    return undefined;
  }, [fetchAllData]);

  const saveFile = useCallback(async (fileName, payload) => {
    setSyncStatus('저장 중...');
    try {
      const res = await saveWorkspaceFile(fileName, payload);
      if (IS_STATIC_MODE) setHasLocalOverrides(true);
      setSyncStatus(res?.bridgeSynced ? '시트 동기화됨' : IS_STATIC_MODE ? '브라우저 저장됨' : '저장됨');
    } catch (err) { setSyncStatus(`저장 실패: ${err.message}`); }
  }, []);

  const standardsMap = useMemo(() => new Map(data.standards.map((s) => [s.id, s])), [data.standards]);
  const conceptsMap = useMemo(() => new Map(data.concepts.map((c) => [c.id, c])), [data.concepts]);
  const unitMap = useMemo(() => new Map(data.units.map((u) => [u.id, u])), [data.units]);
  const studioTheme = useMemo(() => data.themes.find((t) => t.id === studioThemeId) || null, [data.themes, studioThemeId]);

  const metrics = useMemo(() => {
    const conflicts = data.edges.reduce((n, e) => n + (isEdgeInConflict(e, unitMap) ? 1 : 0), 0);
    const savedHours = data.themes.reduce((sum, t) => sum + (t.savedHours || 0), 0);
    return { conflicts, themeCount: data.themes.length, savedHours };
  }, [data.edges, data.themes, unitMap]);
  const advancedAudit = useMemo(() => computeAdvancedAudit({ atoms: data.content_atoms, modules: data.advanced_modules, standards: data.standards }), [data.content_atoms, data.advanced_modules, data.standards]);
  const handleSwitchMode = useCallback((nextMode) => { setAppMode(nextMode); setShowRecommendations(false); setStudioThemeId(null); setActiveView((cur) => (cur === 'RESOURCES' ? 'RESOURCES' : nextMode === 'ADVANCED' ? 'ADV_ASSEMBLE' : 'NETWORK')); }, []);
  const handleUpdateAdvancedModules = useCallback((nextModules) => { commitData({ ...dataRef.current, advanced_modules: nextModules }); saveFile('advanced_modules', nextModules); }, [commitData, saveFile]);
  const handleUpdateContentAtoms = useCallback((nextAtoms) => { commitData({ ...dataRef.current, content_atoms: nextAtoms }); saveFile('content_atoms', nextAtoms); }, [commitData, saveFile]);

  const handleSelectUnit = useCallback((uid) => { setSelectedUnitId(uid); setInspectorTab('UNIT'); }, []);
  const handleSelectEdge = useCallback((eid) => { setSelectedEdgeId(eid); setInspectorTab('CONFLICTS'); }, []);
  const handlePreviewUnitIds = useCallback((ids) => {
    setPreviewUnitIds((prev) => (Array.isArray(ids) && ids.length === 0 && prev.length === 0 ? prev : ids || []));
  }, []);
  const handleCloseRecommendations = useCallback(() => {
    setShowRecommendations(false);
    handlePreviewUnitIds([]);
  }, [handlePreviewUnitIds]);
  const handleOpenStudioFromDrawer = useCallback((id) => { setShowRecommendations(false); setStudioThemeId(id); }, []);

  const handlePreviewUnitWeeks = useCallback((unitId, startWeek, endWeek) => {
    const prev = dataRef.current;
    commitData({ ...prev, units: prev.units.map((u) => (u.id === unitId ? { ...u, plannedWeekStart: startWeek, plannedWeekEnd: endWeek } : u)) });
  }, [commitData]);

  const handleCommitUnitWeeks = useCallback((unitId, startWeek, endWeek) => {
    const prev = dataRef.current;
    const nextUnits = prev.units.map((u) => (u.id === unitId ? { ...u, plannedWeekStart: startWeek, plannedWeekEnd: endWeek } : u));
    commitData({ ...prev, units: nextUnits });
    saveFile('units', nextUnits);
  }, [commitData, saveFile]);

  const handleUpdateEdgeResolution = useCallback((edgeId, mode, bridgeMemo) => {
    const prev = dataRef.current;
    const nextEdges = prev.edges.map((e) => (e.id === edgeId ? { ...e, resolution: { mode, bridgeMemo } } : e));
    commitData({ ...prev, edges: nextEdges });
    saveFile('edges', nextEdges);
  }, [commitData, saveFile]);

  const handleCreateTheme = useCallback((newTheme, alignUnitWeeks) => {
    const prev = dataRef.current;
    const nextThemes = [...prev.themes, newTheme];
    const nextUnits = alignUnitWeeks
      ? prev.units.map((u) => {
          if (!newTheme.unitIds.includes(u.id)) return u;
          const nextStart = newTheme.plannedWeekStart;
          return { ...u, plannedWeekStart: nextStart, plannedWeekEnd: Math.min(TOTAL_WEEKS, nextStart + (u.plannedWeekEnd - u.plannedWeekStart)) };
        })
      : prev.units;
    commitData({ ...prev, themes: nextThemes, units: nextUnits });
    saveFile('themes', nextThemes);
    if (alignUnitWeeks) saveFile('units', nextUnits);
    setCheckedUnitIds([]);
    setHighlightedThemeId(newTheme.id);
  }, [commitData, saveFile]);

  const handleUpdateTheme = useCallback((nextTheme) => {
    const prev = dataRef.current;
    const nextThemes = prev.themes.map((t) => (t.id === nextTheme.id ? nextTheme : t));
    commitData({ ...prev, themes: nextThemes });
    saveFile('themes', nextThemes);
  }, [commitData, saveFile]);

  const handleDeleteTheme = useCallback((themeId) => {
    const prev = dataRef.current;
    const nextThemes = prev.themes.filter((t) => t.id !== themeId);
    commitData({ ...prev, themes: nextThemes });
    saveFile('themes', nextThemes);
    if (highlightedThemeId === themeId) setHighlightedThemeId(null);
    if (studioThemeId === themeId) setStudioThemeId(null);
  }, [commitData, saveFile, highlightedThemeId, studioThemeId]);

  const handleAdoptRecommendation = useCallback((rec) => {
    const prev = dataRef.current;
    const draft = buildAdoptedTheme(rec, new Map(prev.units.map((u) => [u.id, u])));
    const nextThemes = [...prev.themes, draft];
    commitData({ ...prev, themes: nextThemes });
    saveFile('themes', nextThemes);
    setHighlightedThemeId(draft.id);
    setShowRecommendations(false);
    setSemesterMode(draft.semester === 2 ? 'S2' : 'S1');
    setActiveView('BOARD');
    setStudioThemeId(draft.id);
  }, [commitData, saveFile]);

  const handleCreateProjectFolder = useCallback(async (arg) => {
    const themeId = arg?.themeId || arg?.id;
    const res = await createProjectDriveFolder({ themeId, title: arg?.title || '', semester: arg?.semester || 1 });
    const folderId = res?.folderId || res?.folder?.id || res?.id || null;
    const folderUrl = res?.folderUrl || res?.folder?.url || res?.url || null;
    if (themeId && (folderId || folderUrl)) {
      const prev = dataRef.current;
      const key = prev.advanced_modules.some((m) => m.id === themeId) ? 'advanced_modules' : 'themes';
      const nextArr = prev[key].map((t) => (t.id === themeId ? { ...t, driveFolderId: folderId, driveFolderUrl: folderUrl } : t));
      commitData({ ...prev, [key]: nextArr });
      saveFile(key, nextArr);
    }
    return res;
  }, [commitData, saveFile]);

  const handleListProjectFiles = useCallback(async (folderId) => {
    const res = await listProjectDriveFiles(folderId);
    return Array.isArray(res) ? res : res?.files || res?.items || [];
  }, []);

  const handleSaveBridgeConfig = useCallback(async ({ scriptUrl, token }) => {
    await testBridgeConnection(scriptUrl, token);
    setBridgeConfig({ scriptUrl, token });
    applyLoaded(await pullAllFromSheets());
    setSyncDialogOpen(false);
  }, [applyLoaded]);

  const handleDisconnectBridge = useCallback(async () => { clearBridgeConfig(); applyLoaded(await loadWorkspaceData()); }, [applyLoaded]);
  const handlePullFromSheets = useCallback(async () => applyLoaded(await pullAllFromSheets()), [applyLoaded]);
  const handlePushToSheets = useCallback(async () => { setSyncStatus('시트 저장 중...'); await syncAllToSheets(dataRef.current); setSyncStatus('시트 동기화됨'); }, []);
  const handleResetOverrides = useCallback(() => {
    setConfirmState({
      title: '수정 내역 초기화', message: '이 브라우저에서 수정한 일정을 기본값으로 되돌릴까요?',
      confirmLabel: '초기화', destructive: true,
      onConfirm: async () => { setConfirmState(null); try { applyLoaded(await clearStaticOverrides()); } catch (err) { setSyncStatus(`초기화 실패: ${err.message}`); } },
    });
  }, [applyLoaded]);

  const handleToggleCheckUnit = useCallback((unitId) => {
    setCheckedUnitIds((prev) => {
      const next = prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId];
      if (next.length >= 2) setInspectorTab('THEME');
      return next;
    });
  }, []);

  const handleJumpToUnit = useCallback((unitId) => {
    const unit = unitMap.get(unitId);
    if (unit) setSemesterMode(unit.plannedWeekStart <= SEMESTER_SPLIT_WEEK ? 'S1' : 'S2');
    handleSelectUnit(unitId);
    setActiveView('BOARD');
  }, [unitMap, handleSelectUnit]);

  if (loading) {
    return <div className="h-dvh flex items-center justify-center text-sm text-[var(--ink-tertiary)]">교육과정 데이터를 불러오는 중...</div>;
  }

  const syncVisual = SYNC_ICON[syncSource] || SYNC_ICON.snapshot;
  const SyncIcon = syncVisual.Icon;
  const bridgeConnected = syncSource === 'bridge';
  const navItems = appMode === 'ADVANCED' ? ADV_NAV_ITEMS : STD_NAV_ITEMS;
  const showInspector = appMode === 'STANDARD' && (activeView === 'NETWORK' || activeView === 'BOARD');
  const advSum = advancedAudit.summary;

  return (
    <div className="h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] overflow-hidden">
      <header className="px-4 py-2.5 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <h1 className="text-base font-bold tracking-tight text-slate-900">CurriGraph</h1>
            <span className="px-1.5 py-0.5 text-[11px] font-medium bg-[var(--bg-subtle)] text-slate-600 rounded-md whitespace-nowrap shrink-0">3학년</span>
          </div>
          <div className="inline-flex p-0.5 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg text-[11px] font-semibold">
            <button type="button" onClick={() => handleSwitchMode('STANDARD')} className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap ${appMode === 'STANDARD' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>표준</button>
            <button type="button" onClick={() => handleSwitchMode('ADVANCED')} className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap ${appMode === 'ADVANCED' ? 'bg-[var(--accent-solid)] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>고급</button>
          </div>
          <div className="hidden 2xl:flex items-center gap-1.5 pl-2.5 border-l border-slate-200 text-xs tabular-nums">
            {appMode === 'STANDARD' ? (
              <>
                {metrics.conflicts > 0 ? (
                  <button type="button" onClick={() => { if (!showInspector) setActiveView('BOARD'); setInspectorTab('CONFLICTS'); }} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-red-50 text-red-700 border border-red-200 cursor-pointer"><AlertTriangle className="w-3.5 h-3.5" /> 위계 역전 {metrics.conflicts}건</button>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 className="w-3.5 h-3.5" /> 충돌 없음</span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-medium">프로젝트 {metrics.themeCount}개 · -{metrics.savedHours}차시</span>
              </>
            ) : (
              <>
                {advSum.unassignedAtoms > 0 ? (
                  <button type="button" onClick={() => setActiveView('ADV_AUDIT')} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-red-50 text-red-700 border border-red-200 cursor-pointer"><AlertTriangle className="w-3.5 h-3.5" /> 미배당 {advSum.unassignedAtoms}건</button>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 className="w-3.5 h-3.5" /> 전 내용 배당</span>
                )}
                <span className={`px-2 py-0.5 rounded-full border font-medium ${advSum.conflictCount > 0 ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-teal-50 text-teal-800 border-teal-200'}`}>역전 {advSum.conflictCount}건 · 주제 {advSum.moduleCount}개</span>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav className="inline-flex p-0.5 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg text-xs font-semibold">
            {navItems.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => setActiveView(id)} className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md cursor-pointer whitespace-nowrap ${activeView === id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}><Icon className="w-3.5 h-3.5 shrink-0" /> {label}</button>
            ))}
          </nav>
          <button type="button" onClick={() => setSyncDialogOpen(true)} className="cg-press inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 bg-[var(--bg-subtle)] hover:bg-slate-200/70 border border-[var(--border-hairline)] px-2.5 py-1.5 rounded-md cursor-pointer whitespace-nowrap"><SyncIcon className={`w-3.5 h-3.5 shrink-0 ${syncVisual.color}`} /><span>{syncStatus}</span></button>
          {IS_STATIC_MODE && hasLocalOverrides && (<button type="button" onClick={handleResetOverrides} title="브라우저 수정 내역 초기화" aria-label="브라우저 수정 내역 초기화" className="cg-press p-1.5 text-slate-500 hover:text-red-700 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-md cursor-pointer"><RotateCcw className="w-3.5 h-3.5" /></button>)}
        </div>
      </header>
      <main className="flex-1 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
        <div className="flex-1 min-w-0 h-full">
          {activeView === 'RESOURCES' ? (
            <ResourcesView sources={data.sources} standards={data.standards} units={data.units} atoms={data.content_atoms} bridgeConnected={bridgeConnected} onOpenSyncDialog={() => setSyncDialogOpen(true)} />
          ) : appMode === 'ADVANCED' ? (
            <AdvancedWorkspace activeTab={activeView} onChangeTab={setActiveView} atoms={data.content_atoms} modules={data.advanced_modules} templates={data.advanced_templates} presets={data.advanced_presets} standardsMap={standardsMap} audit={advancedAudit} bridgeConnected={bridgeConnected} onUpdateModules={handleUpdateAdvancedModules} onUpdateAtoms={handleUpdateContentAtoms} onCreateProjectFolder={handleCreateProjectFolder} onListProjectFiles={handleListProjectFiles} onOpenSyncDialog={() => setSyncDialogOpen(true)} />
          ) : activeView === 'NETWORK' ? (
            <ConceptNetworkView units={data.units} edges={data.edges} selectedUnitId={selectedUnitId} selectedEdgeId={selectedEdgeId} previewUnitIds={previewUnitIds} showRecommendations={showRecommendations} onToggleRecommendations={() => setShowRecommendations((v) => !v)} onSelectUnit={handleSelectUnit} onSelectEdge={handleSelectEdge} onBatchCheckUnits={(ids) => { setCheckedUnitIds(ids); setInspectorTab('THEME'); }} />
          ) : activeView === 'BOARD' ? (
            <SwimlaneTimeline units={data.units} edges={data.edges} conceptsMap={conceptsMap} themes={data.themes} selectedUnitId={selectedUnitId} selectedEdgeId={selectedEdgeId} checkedUnitIds={checkedUnitIds} highlightedThemeId={highlightedThemeId} semesterMode={semesterMode} onChangeSemesterMode={setSemesterMode} onSelectUnit={handleSelectUnit} onSelectEdge={handleSelectEdge} onToggleCheckUnit={handleToggleCheckUnit} onPreviewUnitWeeks={handlePreviewUnitWeeks} onCommitUnitWeeks={handleCommitUnitWeeks} onOpenProjectStudio={setStudioThemeId} />
          ) : (
            <CoverageAuditView units={data.units} themes={data.themes} standards={data.standards} edges={data.edges} onJumpToUnit={handleJumpToUnit} onOpenProjectStudio={setStudioThemeId} />
          )}
        </div>
        {showInspector && (
          <InspectorPanel activeTab={inspectorTab} onChangeTab={setInspectorTab} units={data.units} edges={data.edges} standardsMap={standardsMap} conceptsMap={conceptsMap} themes={data.themes} sources={data.sources} selectedUnitId={selectedUnitId} selectedEdgeId={selectedEdgeId} checkedUnitIds={checkedUnitIds} highlightedThemeId={highlightedThemeId} onSelectUnit={handleSelectUnit} onCommitUnitWeeks={handleCommitUnitWeeks} onUpdateEdgeResolution={handleUpdateEdgeResolution} onCreateTheme={handleCreateTheme} onDeleteTheme={handleDeleteTheme} onHighlightTheme={setHighlightedThemeId} onClearCheckedUnits={() => setCheckedUnitIds([])} onOpenProjectStudio={setStudioThemeId} />
        )}
      </main>
      {showRecommendations && (
        <RecommendationDrawer recommendations={data.recommendations} units={data.units} edges={data.edges} themes={data.themes} selectedUnitId={selectedUnitId} onPreviewUnitIds={handlePreviewUnitIds} onAdoptRecommendation={handleAdoptRecommendation} onOpenProjectStudio={handleOpenStudioFromDrawer} onClose={handleCloseRecommendations} />
      )}
      {studioTheme && (
        <ProjectLessonStudio theme={studioTheme} units={data.units} standardsMap={standardsMap} bridgeConnected={bridgeConnected} onUpdateTheme={handleUpdateTheme} onDeleteTheme={handleDeleteTheme} onCreateProjectFolder={handleCreateProjectFolder} onListProjectFiles={handleListProjectFiles} onOpenSyncDialog={() => setSyncDialogOpen(true)} onClose={() => setStudioThemeId(null)} />
      )}
      <DriveSyncDialog open={syncDialogOpen} onClose={() => setSyncDialogOpen(false)} sources={data.sources} syncStatus={syncStatus} syncSource={syncSource} onSaveBridgeConfig={handleSaveBridgeConfig} onDisconnectBridge={handleDisconnectBridge} onPullFromSheets={handlePullFromSheets} onPushToSheets={handlePushToSheets} />
      <ConfirmDialog open={Boolean(confirmState)} title={confirmState?.title} message={confirmState?.message} confirmLabel={confirmState?.confirmLabel} destructive={confirmState?.destructive} onConfirm={confirmState?.onConfirm} onCancel={() => setConfirmState(null)} />
    </div>
  );
}
