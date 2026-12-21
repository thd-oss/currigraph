import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X, MoreHorizontal, Trash2, ArrowUp, ArrowDown, Plus, FolderPlus,
  ExternalLink, RefreshCw, FileText, Link2, BookOpen,
} from 'lucide-react';
import { SUBJECT_BADGE_STYLE, TOTAL_WEEKS } from '../utils/graphLogic.js';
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
  const [tab, setTab] = useState('CONTENT');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAddAct, setShowAddAct] = useState(false);
  const [actForm, setActForm] = useState({ kind: 'INQUIRY', title: '', hours: 1, note: '' });
  const [folderFiles, setFolderFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [folderBusy, setFolderBusy] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setTab('CONTENT');
    setShowAddAct(false);
    setFolderFiles([]);
  }, [mod?.id]);

  useEffect(() => {
    if (!mod) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') (menuOpen ? setMenuOpen(false) : onClose?.());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mod, menuOpen, onClose]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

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
      <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside className="relative w-full max-w-[540px] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col">
        <header className="px-5 py-4 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={mod.title || ''}
              onChange={(e) => patch({ title: e.target.value })}
              aria-label="대주제명"
              className="flex-1 min-w-0 text-base font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-teal-500 focus:bg-white rounded-md px-1.5 py-0.5 focus:outline-none"
            />
            <div className="flex items-center gap-1 shrink-0">
              <div className="relative" ref={menuRef}>
                <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label="주제 옵션" className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-1 w-36 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-20 text-xs">
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onDeleteModule?.(mod.id); }}
                      className="w-full px-3 py-1.5 text-left text-red-700 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 주제 삭제
                    </button>
                  </div>
                )}
              </div>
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
                className="px-2 py-0.5 border border-slate-200 rounded-md bg-white"
              >
                <option value={1}>1학기</option>
                <option value={2}>2학기</option>
              </select>
              <input type="number" min={1} max={TOTAL_WEEKS} value={mod.plannedWeekStart || 1} onChange={(e) => { const s = Math.max(1, Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)); patch({ semester: s <= SEMESTER_SPLIT_WEEK ? 1 : 2, plannedWeekStart: s, plannedWeekEnd: Math.max(s, mod.plannedWeekEnd || s) }); }} aria-label="시작 주차" className="w-12 px-1.5 py-0.5 text-center border border-slate-200 rounded-md" />
              <span className="text-slate-400">~</span>
              <input type="number" min={mod.plannedWeekStart || 1} max={TOTAL_WEEKS} value={mod.plannedWeekEnd || 1} onChange={(e) => patch({ plannedWeekEnd: Math.max(mod.plannedWeekStart || 1, Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)) })} aria-label="종료 주차" className="w-12 px-1.5 py-0.5 text-center border border-slate-200 rounded-md" />
              <span className="text-slate-500">주</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
              총 {stats.totalHours}차시 (내용 {stats.coreHours} + 활동 {stats.customHours})
            </span>
          </div>

          <input type="text" value={mod.drivingQuestion || ''} onChange={(e) => patch({ drivingQuestion: e.target.value })} placeholder="핵심 탐구 질문 입력" aria-label="핵심 탐구 질문" className="w-full px-2.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500" />

          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold">
            <button type="button" onClick={() => setTab('CONTENT')} className={`px-3 py-1 rounded-md cursor-pointer tabular-nums ${tab === 'CONTENT' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
              배당 내용·활동 ({stats.atomCount + customActivities.length})
            </button>
            <button type="button" onClick={() => setTab('PAGES')} className={`px-3 py-1 rounded-md cursor-pointer tabular-nums ${tab === 'PAGES' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
              교과서 쪽수 지도
            </button>
            <button type="button" onClick={() => setTab('FILES')} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md cursor-pointer ${tab === 'FILES' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
              산출물 폴더
              {mod.driveFolderUrl && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'CONTENT' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">배당된 순수 내용 ({assignedAtoms.length})</h3>
                <button type="button" onClick={() => setShowAddAct((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> 주제 활동 추가
                </button>
              </div>

              {showAddAct && (
                <form onSubmit={handleAddActivity} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="grid grid-cols-[84px_1fr_64px] gap-2">
                    <select value={actForm.kind} onChange={(e) => setActForm((f) => ({ ...f, kind: e.target.value }))} className="px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md">
                      {CUSTOM_ACTIVITY_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                    </select>
                    <input type="text" required value={actForm.title} onChange={(e) => setActForm((f) => ({ ...f, title: e.target.value }))} placeholder="활동 제목" className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
                    <input type="number" min={1} max={10} value={actForm.hours} onChange={(e) => setActForm((f) => ({ ...f, hours: Number(e.target.value) }))} className="px-1.5 py-1.5 text-xs text-center tabular-nums bg-white border border-slate-300 rounded-md" />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="text" value={actForm.note} onChange={(e) => setActForm((f) => ({ ...f, note: e.target.value }))} placeholder="메모" className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
                    <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer">추가</button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {assignedAtoms.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">배당된 내용 카드가 없습니다.</div>
                ) : assignedAtoms.map((atom, idx) => (
                  <div key={atom.id} className="px-3 py-2.5 flex items-start gap-2 text-xs bg-white hover:bg-slate-50">
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[atom.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>{atom.subject}</span>
                        <span className="text-[11px] text-slate-500 tabular-nums">{atom.textbookScope}</span>
                      </div>
                      <div className="font-semibold text-slate-900">{atom.title}</div>
                      <div className="text-[11px] text-slate-500">{atom.skillScope}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 tabular-nums">
                      <input type="number" min={1} max={12} value={atom.coreHours} onChange={(e) => onUpdateAtomHours?.(atom.id, Math.max(1, Number(e.target.value) || 1))} aria-label={`${atom.title} 시수`} className="w-11 px-1 py-0.5 text-center border border-slate-200 rounded text-[11px]" />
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
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {customActivities.map((act) => {
                      const meta = CUSTOM_ACTIVITY_KINDS.find((k) => k.id === act.kind) || CUSTOM_ACTIVITY_KINDS[1];
                      return (
                        <div key={act.id} className="px-3 py-2 flex items-center gap-2 text-xs bg-slate-50/60">
                          <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${meta.className}`}>{meta.label}</span>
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
                <div key={subject} className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                      <BookOpen className="w-3 h-3" /> {subject}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {rows.reduce((s, r) => s + r.coreHours, 0)}차시
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {rows.map((r) => (
                      <div key={r.atomId} className="p-2 rounded-lg bg-slate-50 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{r.title}</span>
                          <span className="text-[11px] font-medium text-teal-700 tabular-nums shrink-0">{r.textbookScope}</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(r.standardIds || []).map((sid) => {
                            const s = standardsMap?.get(sid);
                            return (
                              <span key={sid} title={s?.text || sid} className="px-1.5 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-600 tabular-nums">{sid}</span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'FILES' && (
            <section className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">산출물 폴더</h3>
                {mod.driveFolderUrl ? (
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={!bridgeConnected || filesLoading} onClick={() => loadFiles(mod.driveFolderId)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer">
                      <RefreshCw className={`w-3 h-3 ${filesLoading ? 'animate-spin' : ''}`} /> 새로고침
                    </button>
                    <a href={mod.driveFolderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100">
                      폴더 열기 <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ) : bridgeConnected ? (
                  <button type="button" disabled={folderBusy} onClick={handleCreateFolder} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer disabled:opacity-50">
                    <FolderPlus className="w-3.5 h-3.5" /> {folderBusy ? '생성 중...' : '전용 드라이브 폴더 만들기'}
                  </button>
                ) : (
                  <button type="button" onClick={onOpenSyncDialog} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                    <Link2 className="w-3.5 h-3.5" /> 드라이브 연결
                  </button>
                )}
              </div>
              {mod.driveFolderUrl && (
                <div className="space-y-1.5">
                  {filesLoading ? <div className="text-xs text-slate-500">불러오는 중...</div> : folderFiles.length === 0 ? <div className="text-xs text-slate-500">등록된 파일이 없습니다.</div> : folderFiles.map((file) => (
                    <a key={file.id || file.url} href={file.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg hover:border-teal-300">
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
