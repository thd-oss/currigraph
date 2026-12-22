import React, { useEffect, useMemo, useState } from 'react';
import {
  X, Trash2, ArrowUp, ArrowDown, Plus, FolderPlus,
  ExternalLink, RefreshCw, FileText, Link2,
} from 'lucide-react';
import OverflowMenu from './ui/OverflowMenu.jsx';
import SubjectDot from './ui/SubjectDot.jsx';
import AdvancedWeeklyFlowTab from './AdvancedWeeklyFlowTab.jsx';
import { TOTAL_WEEKS } from '../utils/graphLogic.js';
import { SEMESTER_SPLIT_WEEK } from '../utils/coverageEngine.js';
import { CUSTOM_ACTIVITY_KINDS, computeModuleStats, moveAtomInModule } from '../utils/advancedEngine.js';

export default function AdvancedThemeDrawer({
  module: mod,
  atomMap,
  standardsMap,
  allModules = [],
  bridgeConnected = false,
  onUpdateModule,
  onUpdateModules,
  onDeleteModule,
  onUnassignAtom,
  onUpdateAtomHours,
  onCreateProjectFolder,
  onListProjectFiles,
  onOpenSyncDialog,
  onClose,
}) {
  const hasFlow = Boolean(mod?.weeklyFlow?.length);
  const [tab, setTab] = useState(hasFlow ? 'FLOW' : 'CONTENT');
  const [showAddAct, setShowAddAct] = useState(false);
  const [actForm, setActForm] = useState({ kind: 'INQUIRY', title: '', hours: 1, note: '' });
  const [folderFiles, setFolderFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [folderBusy, setFolderBusy] = useState(false);

  useEffect(() => {
    setTab(mod?.weeklyFlow?.length ? 'FLOW' : 'CONTENT');
    setShowAddAct(false);
    setFolderFiles([]);
  }, [mod?.id]);

  useEffect(() => {
    if (!mod) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mod, onClose]);

  const stats = useMemo(
    () => (mod ? computeModuleStats(mod, atomMap) : { atomCount: 0, coreHours: 0, customHours: 0, totalHours: 0, standardIds: [], pageMapBySubject: {} }),
    [mod, atomMap]
  );

  const loadFiles = async (folderId) => {
    if (!folderId || !onListProjectFiles) return;
    setFilesLoading(true);
    try {
      const res = await onListProjectFiles(folderId);
      setFolderFiles(Array.isArray(res) ? res : res?.files || []);
    } catch {
      setFolderFiles([]);
    } finally {
      setFilesLoading(false);
    }
  };

  useEffect(() => {
    if (mod?.driveFolderId && bridgeConnected) loadFiles(mod.driveFolderId);
  }, [mod?.driveFolderId, bridgeConnected]);

  if (!mod) return null;

  const patch = (fields) => onUpdateModule?.({ ...mod, ...fields });
  const assignedAtoms = (mod.atomIds || []).map((id) => atomMap.get(id)).filter(Boolean);
  const customActivities = mod.customActivities || [];

  const handleToggleStep = (stepId) => {
    const prev = Array.isArray(mod.completedStepIds) ? mod.completedStepIds : [];
    const next = prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId];
    patch({ completedStepIds: next });
  };

  const handleAddActivity = (e) => {
    e.preventDefault();
    if (!actForm.title.trim()) return;
    const next = [
      ...customActivities,
      {
        id: `ACT_${Date.now()}`,
        kind: actForm.kind,
        title: actForm.title.trim(),
        hours: Math.max(1, Number(actForm.hours) || 1),
        note: actForm.note.trim(),
      },
    ];
    patch({ customActivities: next });
    setActForm({ kind: 'INQUIRY', title: '', hours: 1, note: '' });
    setShowAddAct(false);
  };

  const handleCreateFolder = async () => {
    if (!onCreateProjectFolder) return;
    setFolderBusy(true);
    try {
      await onCreateProjectFolder({ themeId: mod.id, title: mod.title, semester: mod.semester });
    } finally {
      setFolderBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="주제 세부 편집">
      <div className="fixed inset-0 bg-slate-900/20" onClick={onClose} aria-hidden="true" />
      <aside className="cg-drawer-enter relative w-full max-w-[580px] h-dvh bg-white border-l border-[var(--border-hairline)] flex flex-col pb-[env(safe-area-inset-bottom,0px)]" style={{ boxShadow: 'var(--shadow-overlay)' }}>
        <header className="px-5 py-4 border-b border-[var(--border-hairline)] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={mod.title || ''}
              onChange={(e) => patch({ title: e.target.value })}
              aria-label="대주제명"
              className="flex-1 min-w-0 text-base font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-teal-500 focus:bg-white rounded-md px-1.5 py-0.5 focus:outline-none"
            />
            <div className="flex items-center gap-1 shrink-0">
              <OverflowMenu
                ariaLabel="주제 옵션"
                items={[{ id: 'delete', label: '주제 삭제', icon: Trash2, destructive: true, onClick: () => onDeleteModule?.(mod.id) }]}
              />
              <button type="button" onClick={onClose} aria-label="세부 편집 닫기" className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <div className="flex items-center gap-1.5">
              <select
                value={mod.semester}
                onChange={(e) => {
                  const sem = Number(e.target.value) === 2 ? 2 : 1;
                  const s = sem === 1 ? Math.min(SEMESTER_SPLIT_WEEK, mod.plannedWeekStart || 1) : Math.max(SEMESTER_SPLIT_WEEK + 1, mod.plannedWeekStart || 18);
                  const end = sem === 1 ? Math.min(SEMESTER_SPLIT_WEEK, Math.max(s, mod.plannedWeekEnd || s)) : Math.max(s, Math.min(TOTAL_WEEKS, mod.plannedWeekEnd || s));
                  patch({ semester: sem, plannedWeekStart: s, plannedWeekEnd: end });
                }}
                aria-label="학기"
                className="px-2 py-0.5 border border-[var(--border-hairline)] rounded-md bg-white"
              >
                <option value={1}>1학기</option>
                <option value={2}>2학기</option>
              </select>
              <input type="number" min={1} max={TOTAL_WEEKS} value={mod.plannedWeekStart || 1} onChange={(e) => { const s = Math.max(1, Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)); patch({ semester: s <= SEMESTER_SPLIT_WEEK ? 1 : 2, plannedWeekStart: s, plannedWeekEnd: Math.max(s, mod.plannedWeekEnd || s) }); }} aria-label="시작 주차" className="w-12 px-1.5 py-0.5 text-center border border-[var(--border-hairline)] rounded-md" />
              <span className="text-slate-400">~</span>
              <input type="number" min={mod.plannedWeekStart || 1} max={TOTAL_WEEKS} value={mod.plannedWeekEnd || 1} onChange={(e) => patch({ plannedWeekEnd: Math.max(mod.plannedWeekStart || 1, Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)) })} aria-label="종료 주차" className="w-12 px-1.5 py-0.5 text-center border border-[var(--border-hairline)] rounded-md" />
              <span className="text-slate-500">주</span>
            </div>
            <span className="text-[11px] font-semibold text-teal-800">
              총 {stats.totalHours}차시 (내용 {stats.coreHours} + 활동 {stats.customHours})
            </span>
          </div>

          <input type="text" value={mod.drivingQuestion || ''} onChange={(e) => patch({ drivingQuestion: e.target.value })} placeholder="핵심 탐구 질문 입력" aria-label="핵심 탐구 질문" className="w-full px-2.5 py-1.5 text-xs text-slate-700 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500" />

          <div className="inline-flex p-0.5 bg-slate-100 border border-[var(--border-hairline)] rounded-lg text-[11px] sm:text-xs font-semibold max-w-full overflow-x-auto">
            {hasFlow && (
              <button type="button" onClick={() => setTab('FLOW')} className={`px-2.5 sm:px-3 py-1 rounded-md cursor-pointer whitespace-nowrap ${tab === 'FLOW' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
                수업 흐름
              </button>
            )}
            <button type="button" onClick={() => setTab('CONTENT')} className={`px-2.5 sm:px-3 py-1 rounded-md cursor-pointer tabular-nums whitespace-nowrap ${tab === 'CONTENT' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
              내용·활동 ({stats.atomCount + customActivities.length})
            </button>
            <button type="button" onClick={() => setTab('PAGES')} className={`px-2.5 sm:px-3 py-1 rounded-md cursor-pointer whitespace-nowrap ${tab === 'PAGES' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
              쪽수 지도
            </button>
            <button type="button" onClick={() => setTab('FILES')} className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md cursor-pointer whitespace-nowrap ${tab === 'FILES' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
              산출물 폴더
              {mod.driveFolderUrl && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
            </button>
          </div>
        </header>

        <div className="scroll-pane flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'FLOW' && hasFlow && (
            <AdvancedWeeklyFlowTab module={mod} atomMap={atomMap} onToggleStep={handleToggleStep} />
          )}

          {tab === 'CONTENT' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">배당된 순수 내용 ({assignedAtoms.length})</h3>
                <button type="button" onClick={() => setShowAddAct((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-50 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> 주제 활동 추가
                </button>
              </div>

              {showAddAct && (
                <form onSubmit={handleAddActivity} className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-2">
                  <div className="grid grid-cols-[84px_1fr_64px] gap-2">
                    <select value={actForm.kind} onChange={(e) => setActForm((f) => ({ ...f, kind: e.target.value }))} className="px-2 py-1.5 text-xs bg-white border border-[var(--border-hairline)] rounded-md">
                      {CUSTOM_ACTIVITY_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                    </select>
                    <input type="text" required value={actForm.title} onChange={(e) => setActForm((f) => ({ ...f, title: e.target.value }))} placeholder="활동 제목" className="px-2.5 py-1.5 text-xs bg-white border border-[var(--border-hairline)] rounded-md" />
                    <input type="number" min={1} max={10} value={actForm.hours} onChange={(e) => setActForm((f) => ({ ...f, hours: Number(e.target.value) }))} className="px-1.5 py-1.5 text-xs text-center tabular-nums bg-white border border-[var(--border-hairline)] rounded-md" />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="text" value={actForm.note} onChange={(e) => setActForm((f) => ({ ...f, note: e.target.value }))} placeholder="메모" className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[var(--border-hairline)] rounded-md" />
                    <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer">추가</button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 border border-[var(--border-hairline)] rounded-xl overflow-hidden bg-white">
                {assignedAtoms.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">배당된 내용 카드가 없습니다.</div>
                ) : assignedAtoms.map((atom, idx) => (
                  <div key={atom.id} className="px-3 py-2.5 flex items-start gap-2 text-xs hover:bg-slate-50/70">
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <SubjectDot subject={atom.subject} className="text-[11px] font-semibold text-slate-700" />
                        <span className="text-[11px] text-slate-400 tabular-nums">{atom.textbookScope}</span>
                      </div>
                      <div className="font-semibold text-slate-900">{atom.title}</div>
                      <div className="text-[11px] text-slate-500">{atom.skillScope}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 tabular-nums">
                      <input type="number" min={1} max={12} value={atom.coreHours} onChange={(e) => onUpdateAtomHours?.(atom.id, Math.max(1, Number(e.target.value) || 1))} aria-label={`${atom.title} 시수`} className="w-11 px-1 py-0.5 text-center border border-[var(--border-hairline)] rounded text-[11px]" />
                      <button type="button" disabled={idx === 0} onClick={() => onUpdateModules?.(moveAtomInModule(allModules, mod.id, atom.id, -1))} aria-label="위로 이동" className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" disabled={idx === assignedAtoms.length - 1} onClick={() => onUpdateModules?.(moveAtomInModule(allModules, mod.id, atom.id, 1))} aria-label="아래로 이동" className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => onUnassignAtom?.(atom.id)} aria-label="팔레트로 빼기" className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>

              {customActivities.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-700">주제 통합 활동 ({customActivities.length})</h4>
                  <div className="divide-y divide-slate-100 border border-[var(--border-hairline)] rounded-xl overflow-hidden bg-white">
                    {customActivities.map((act) => {
                      const meta = CUSTOM_ACTIVITY_KINDS.find((k) => k.id === act.kind) || CUSTOM_ACTIVITY_KINDS[1];
                      return (
                        <div key={act.id} className="px-3 py-2 flex items-center gap-2 text-xs">
                          <span className="text-[11px] font-semibold text-teal-700 shrink-0 w-8">{meta.label}</span>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-slate-900 truncate">{act.title}</div>
                            {act.note && <div className="text-[11px] text-slate-500 truncate">{act.note}</div>}
                          </div>
                          <span className="text-[11px] font-semibold text-slate-600 tabular-nums shrink-0">{act.hours}차시</span>
                          <button type="button" onClick={() => patch({ customActivities: customActivities.filter((a) => a.id !== act.id) })} aria-label="활동 삭제" className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'PAGES' && (
            <div className="space-y-3">
              {Object.keys(stats.pageMapBySubject).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">배당된 교과서 범위가 없습니다.</div>
              ) : Object.entries(stats.pageMapBySubject).map(([subject, rows]) => (
                <div key={subject} className="rounded-xl border border-[var(--border-hairline)] bg-white overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
                    <SubjectDot subject={subject} dotSize="w-2 h-2" className="font-bold text-slate-900" />
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {rows.reduce((s, r) => s + r.coreHours, 0)}차시
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <div key={r.atomId} className="px-3.5 py-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{r.title}</span>
                          <span className="text-[11px] font-medium text-teal-700 tabular-nums shrink-0">{r.textbookScope}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {(r.standardIds || []).join(', ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'FILES' && (
            <section className="p-4 rounded-xl bg-[var(--bg-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">산출물 폴더</h3>
                {mod.driveFolderUrl ? (
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={!bridgeConnected || filesLoading} onClick={() => loadFiles(mod.driveFolderId)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-[var(--border-hairline)] rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer">
                      <RefreshCw className={`w-3 h-3 ${filesLoading ? 'animate-spin' : ''}`} /> 새로고침
                    </button>
                    <a href={mod.driveFolderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-white border border-[var(--border-strong)] rounded-md hover:bg-slate-50">
                      폴더 열기 <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ) : bridgeConnected ? (
                  <button type="button" disabled={folderBusy} onClick={handleCreateFolder} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--accent-solid)] rounded-lg hover:bg-[var(--accent-hover)] cursor-pointer disabled:opacity-50">
                    <FolderPlus className="w-3.5 h-3.5" /> {folderBusy ? '생성 중...' : '전용 드라이브 폴더 만들기'}
                  </button>
                ) : (
                  <button type="button" onClick={onOpenSyncDialog} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-50 cursor-pointer">
                    <Link2 className="w-3.5 h-3.5" /> 드라이브 연결
                  </button>
                )}
              </div>
              {mod.driveFolderUrl && (
                <div className="space-y-1.5">
                  {filesLoading ? <div className="text-xs text-slate-500">불러오는 중...</div> : folderFiles.length === 0 ? <div className="text-xs text-slate-500">등록된 파일이 없습니다.</div> : folderFiles.map((file) => (
                    <a key={file.id || file.url} href={file.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2.5 py-1.5 text-xs bg-white border border-[var(--border-hairline)] rounded-lg hover:border-[var(--border-strong)]">
                      <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate flex-1 text-slate-800">{file.name}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
