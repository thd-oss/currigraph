import React, { useEffect, useMemo, useState } from 'react';
import AtomPalette from './AtomPalette.jsx';
import ThemeAssemblerBoard from './ThemeAssemblerBoard.jsx';
import AdvancedThemeDrawer from './AdvancedThemeDrawer.jsx';
import AdvancedCoverageView from './AdvancedCoverageView.jsx';
import ConfirmDialog from './ui/ConfirmDialog.jsx';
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
  presets = [],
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
  const [confirmState, setConfirmState] = useState(null);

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

  const handleLoadPreset = (preset) => {
    const sourceModules = preset?.modules || templates;
    const label = preset?.label || '8대 주제 예시안';
    if (!sourceModules.length) return;
    const apply = () => {
      const cloned = cloneTemplateModules(sourceModules);
      onUpdateModules?.(cloned);
      setActiveModuleId(cloned[0]?.id || null);
      setDrawerModuleId(null);
    };
    if (modules.length === 0) return apply();
    setConfirmState({
      title: '재구성안 불러오기',
      message: `현재 구성을 '${label}'(으)로 교체할까요?`,
      confirmLabel: '교체하기',
      onConfirm: () => { setConfirmState(null); apply(); },
    });
  };

  const handleClearModules = () => {
    if (modules.length === 0) return;
    setConfirmState({
      title: '백지 시작',
      message: '모든 주제를 비우고 처음부터 새로 구성할까요?',
      confirmLabel: '비우기',
      destructive: true,
      onConfirm: () => {
        setConfirmState(null);
        onUpdateModules?.([]);
        setActiveModuleId(null);
        setDrawerModuleId(null);
      },
    });
  };

  const handleUpdateModule = (nextMod) => {
    onUpdateModules?.(modules.map((m) => (m.id === nextMod.id ? nextMod : m)));
  };

  const handleDeleteModule = (moduleId) => {
    setConfirmState({
      title: '주제 삭제',
      message: '이 주제를 삭제하면 배당된 내용은 팔레트로 돌아갑니다.',
      confirmLabel: '삭제',
      destructive: true,
      onConfirm: () => {
        setConfirmState(null);
        onUpdateModules?.(modules.filter((m) => m.id !== moduleId));
        if (drawerModuleId === moduleId) setDrawerModuleId(null);
      },
    });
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
        <div className="scroll-pane flex flex-col lg:flex-row gap-3 h-full overflow-y-auto lg:overflow-hidden">
          <AtomPalette
            atomRows={audit.atomRows}
            activeModule={activeModule}
            onAssignAtom={handleAssignAtom}
          />
          <ThemeAssemblerBoard
            modules={modules}
            presets={presets}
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
            onLoadPreset={handleLoadPreset}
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
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}
