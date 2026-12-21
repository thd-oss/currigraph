import React, { useEffect, useMemo, useState } from 'react';
import AtomPalette from './AtomPalette.jsx';
import ThemeAssemblerBoard from './ThemeAssemblerBoard.jsx';
import AdvancedThemeDrawer from './AdvancedThemeDrawer.jsx';
import AdvancedCoverageView from './AdvancedCoverageView.jsx';
import {
  buildAtomMap,
  assignAtomToModule,
  unassignAtom,
  createEmptyModule,
  cloneTemplateModules,
} from '../utils/advancedEngine.js';

export default function AdvancedWorkspace({
  activeTab,
  onChangeTab,
  atoms = [],
  modules = [],
  templates = [],
  standardsMap,
  audit,
  bridgeConnected,
  onUpdateModules,
  onUpdateAtoms,
  onCreateProjectFolder,
  onListProjectFiles,
  onOpenSyncDialog,
}) {
  const [semesterMode, setSemesterMode] = useState('ALL');
  const [activeModuleId, setActiveModuleId] = useState(modules[0]?.id || null);
  const [drawerModuleId, setDrawerModuleId] = useState(null);

  useEffect(() => {
    if (modules.length === 0) {
      setActiveModuleId(null);
      setDrawerModuleId(null);
      return;
    }
    if (!activeModuleId || !modules.some((m) => m.id === activeModuleId)) {
      setActiveModuleId(modules[0].id);
    }
  }, [modules, activeModuleId]);

  const atomMap = useMemo(() => buildAtomMap(atoms), [atoms]);
  const activeModule = useMemo(
    () => modules.find((m) => m.id === activeModuleId) || null,
    [modules, activeModuleId]
  );
  const drawerModule = useMemo(
    () => modules.find((m) => m.id === drawerModuleId) || null,
    [modules, drawerModuleId]
  );

  const handleAssignAtom = (atomId, targetModuleId) => {
    onUpdateModules?.(assignAtomToModule(modules, atomId, targetModuleId));
  };

  const handleUnassignAtom = (atomId) => {
    onUpdateModules?.(unassignAtom(modules, atomId));
  };

  const handleCreateModule = (sem) => {
    const nextMod = createEmptyModule(sem, modules);
    onUpdateModules?.([...modules, nextMod]);
    setActiveModuleId(nextMod.id);
    setDrawerModuleId(nextMod.id);
  };

  const handleLoadTemplates = () => {
    if (!templates.length) return;
    if (modules.length > 0 && !window.confirm('현재 고급 주제 구성을 8대 주제 예시안으로 교체할까요?')) return;
    const cloned = cloneTemplateModules(templates);
    onUpdateModules?.(cloned);
    setActiveModuleId(cloned[0]?.id || null);
    setDrawerModuleId(null);
  };

  const handleClearModules = () => {
    if (modules.length > 0 && !window.confirm('모든 주제를 비우고 백지 상태에서 새로 시작할까요?')) return;
    onUpdateModules?.([]);
    setActiveModuleId(null);
    setDrawerModuleId(null);
  };

  const handleUpdateModule = (nextMod) => {
    onUpdateModules?.(modules.map((m) => (m.id === nextMod.id ? nextMod : m)));
  };

  const handleDeleteModule = (moduleId) => {
    if (!window.confirm('이 주제를 삭제할까요? 배당된 내용은 팔레트로 돌아갑니다.')) return;
    onUpdateModules?.(modules.filter((m) => m.id !== moduleId));
    if (drawerModuleId === moduleId) setDrawerModuleId(null);
  };

  const handleUpdateAtomHours = (atomId, nextHours) => {
    onUpdateAtoms?.(atoms.map((a) => (a.id === atomId ? { ...a, coreHours: nextHours } : a)));
  };

  return (
    <>
      {activeTab === 'ADV_AUDIT' ? (
        <AdvancedCoverageView
          audit={audit}
          onGoToAssembler={() => onChangeTab?.('ADV_ASSEMBLE')}
          onOpenModuleDrawer={(id) => {
            setActiveModuleId(id);
            setDrawerModuleId(id);
            onChangeTab?.('ADV_ASSEMBLE');
          }}
        />
      ) : (
        <div className="flex flex-col lg:flex-row gap-3 h-full overflow-hidden">
          <AtomPalette
            atomRows={audit.atomRows}
            activeModule={activeModule}
            onAssignAtom={handleAssignAtom}
          />
          <ThemeAssemblerBoard
            modules={modules}
            atomMap={atomMap}
            conflicts={audit.conflicts}
            activeModuleId={activeModuleId}
            semesterMode={semesterMode}
            onChangeSemesterMode={setSemesterMode}
            onSelectModule={setActiveModuleId}
            onOpenModuleDrawer={(id) => {
              setActiveModuleId(id);
              setDrawerModuleId(id);
            }}
            onCreateModule={handleCreateModule}
            onLoadTemplates={handleLoadTemplates}
            onClearModules={handleClearModules}
            onDropAtom={handleAssignAtom}
            onUnassignAtom={handleUnassignAtom}
          />
        </div>
      )}

      {drawerModule && (
        <AdvancedThemeDrawer
          module={drawerModule}
          atomMap={atomMap}
          standardsMap={standardsMap}
          allModules={modules}
          bridgeConnected={bridgeConnected}
          onUpdateModule={handleUpdateModule}
          onUpdateModules={onUpdateModules}
          onDeleteModule={handleDeleteModule}
          onUnassignAtom={handleUnassignAtom}
          onUpdateAtomHours={handleUpdateAtomHours}
          onCreateProjectFolder={onCreateProjectFolder}
          onListProjectFiles={onListProjectFiles}
          onOpenSyncDialog={onOpenSyncDialog}
          onClose={() => setDrawerModuleId(null)}
        />
      )}
    </>
  );
}
