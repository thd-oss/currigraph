import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X, MoreHorizontal, Trash2, ArrowUp, ArrowDown, Plus, Merge, Split,
  PauseCircle, Undo2, FolderPlus, ExternalLink, RefreshCw, FileText, Link2,
} from 'lucide-react';
import { SUBJECT_BADGE_STYLE, TOTAL_WEEKS } from '../utils/graphLogic.js';
import {
  buildDefaultScheduleForTheme, recalculateThemeHours, mergeScheduleSlots,
  unmergeScheduleSlot, moveScheduleSlot, insertCustomSlot, removeCustomSlot,
  holdLessonSlot, restoreHeldLesson, getAllLessonsFromUnits,
} from '../utils/coverageEngine.js';

const KIND_META = {
  TEXTBOOK: { label: '교과', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  INTEGRATED: { label: '통합', className: 'bg-teal-50 text-teal-800 border-teal-200' },
  INTRO: { label: '도입', className: 'bg-sky-50 text-sky-800 border-sky-200' },
  BRIDGE: { label: '브릿지', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  PRESENTATION: { label: '발표', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export default function ProjectLessonStudio({
  theme, units = [], standardsMap, bridgeConnected = false,
  onUpdateTheme, onDeleteTheme, onCreateProjectFolder, onListProjectFiles, onOpenSyncDialog, onClose,
}) {
  const [selectedSlotIds, setSelectedSlotIds] = useState([]);
  const [mergeForm, setMergeForm] = useState({ title: '', hours: 1, note: '' });
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState({ kind: 'INTRO', title: '', hours: 1, note: '' });
  const [menuOpen, setMenuOpen] = useState(false);
  const [folderFiles, setFolderFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [folderBusy, setFolderBusy] = useState(false);
  const [studioTab, setStudioTab] = useState('SCHEDULE');
  const menuRef = useRef(null);

  useEffect(() => { setSelectedSlotIds([]); setShowAddForm(false); setFolderFiles([]); setStudioTab('SCHEDULE'); }, [theme?.id]);

  useEffect(() => {
    if (!theme) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') (menuOpen ? setMenuOpen(false) : onClose?.()); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [theme, menuOpen, onClose]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const lessonMap = useMemo(() => new Map(getAllLessonsFromUnits(units).map((l) => [l.lessonId, l])), [units]);
  const schedule = useMemo(() => (theme ? buildDefaultScheduleForTheme(theme, unitMap) : []), [theme, unitMap]);
  const hours = useMemo(
    () => (theme ? recalculateThemeHours(theme, unitMap) : { originalHours: 0, plannedHours: 0, savedHours: 0 }),
    [theme, unitMap]
  );

  const loadFiles = async (folderId) => {
    if (!folderId || !onListProjectFiles) return;
    setFilesLoading(true);
    try {
      const res = await onListProjectFiles(folderId);
      setFolderFiles(Array.isArray(res) ? res : res?.files || []);
    } catch { setFolderFiles([]); } finally { setFilesLoading(false); }
  };

  useEffect(() => {
    if (theme?.driveFolderId && bridgeConnected) loadFiles(theme.driveFolderId);
  }, [theme?.driveFolderId, bridgeConnected]);

  if (!theme) return null;

  const commitTheme = (draft) => onUpdateTheme?.({ ...draft, savedHours: recalculateThemeHours(draft, unitMap).savedHours });
  const commitSchedule = (nextSchedule) => commitTheme({ ...theme, integratedSchedule: nextSchedule });
  const patchField = (patch) => onUpdateTheme?.({ ...theme, ...patch });

  const toggleSlot = (slotId) => {
    setSelectedSlotIds((prev) => {
      const next = prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId];
      if (next.length >= 2 && prev.length < 2) {
        const picked = schedule.filter((s) => next.includes(s.slotId));
        const sumH = picked.reduce((sum, s) => sum + (Number(s.hours) || 1), 0);
        setMergeForm({ title: picked[0]?.title || '통합 활동', hours: Math.max(1, sumH - 1), note: '' });
      }
      return next;
    });
  };

  const handleMerge = (e) => {
    e.preventDefault();
    if (selectedSlotIds.length < 2) return;
    commitSchedule(mergeScheduleSlots(schedule, selectedSlotIds, {
      title: mergeForm.title.trim() || '통합 차시',
      hours: Math.max(1, Number(mergeForm.hours) || 1),
      note: mergeForm.note.trim(),
    }));
    setSelectedSlotIds([]);
    setMergeForm({ title: '', hours: 1, note: '' });
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!addForm.title.trim()) return;
    commitSchedule(insertCustomSlot(schedule, {
      kind: addForm.kind,
      title: addForm.title.trim(),
      hours: Math.max(1, Number(addForm.hours) || 1),
      note: addForm.note.trim(),
    }));
    setAddForm({ kind: 'INTRO', title: '', hours: 1, note: '' });
    setShowAddForm(false);
  };

  const handleHold = (slotId) => {
    commitTheme(holdLessonSlot({ ...theme, integratedSchedule: schedule }, slotId));
    setSelectedSlotIds((prev) => prev.filter((id) => id !== slotId));
  };

  const handleRestore = (lessonId) => {
    commitTheme(restoreHeldLesson({ ...theme, integratedSchedule: schedule }, lessonId, lessonMap));
  };

  const handleCreateFolder = async () => {
    if (!onCreateProjectFolder) return;
    setFolderBusy(true);
    try { await onCreateProjectFolder(theme); } finally { setFolderBusy(false); }
  };

  const omittedIds = theme.omittedLessonIds || [];
  const stdCount = new Set((theme.unitIds || []).flatMap((uid) => unitMap.get(uid)?.standardIds || [])).size;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="프로젝트 차시 스튜디오">
      <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside className="relative w-full max-w-[600px] h-full bg-white border-l border-slate-200 shadow-xl flex flex-col">
        <header className="px-5 py-3.5 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <input type="text" value={theme.title || ''} onChange={(e) => patchField({ title: e.target.value })} aria-label="프로젝트 제목" className="flex-1 min-w-0 text-base font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-teal-500 focus:bg-white rounded-md px-1.5 py-0.5 focus:outline-none" />
            <div className="flex items-center gap-1 shrink-0">
              <div className="relative" ref={menuRef}>
                <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label="프로젝트 추가 메뉴" aria-expanded={menuOpen} className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-40 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-20 text-xs">
                    <button type="button" onClick={() => { setMenuOpen(false); onDeleteTheme?.(theme.id); }} className="w-full px-3 py-2 flex items-center gap-2 text-red-700 hover:bg-red-50 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" /> 프로젝트 삭제
                    </button>
                  </div>
                )}
              </div>
              <button type="button" onClick={onClose} aria-label="스튜디오 닫기" className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 tabular-nums">
              <input type="number" min={1} max={TOTAL_WEEKS} value={theme.plannedWeekStart || 1} onChange={(e) => { const s = Math.max(1, Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)); patchField({ plannedWeekStart: s, plannedWeekEnd: Math.max(s, theme.plannedWeekEnd || s) }); }} aria-label="시작 주차" className="w-12 px-1.5 py-0.5 text-center border border-slate-200 rounded-md" />
              <span className="text-slate-400">~</span>
              <input type="number" min={theme.plannedWeekStart || 1} max={TOTAL_WEEKS} value={theme.plannedWeekEnd || 1} onChange={(e) => patchField({ plannedWeekEnd: Math.max(theme.plannedWeekStart || 1, Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)) })} aria-label="종료 주차" className="w-12 px-1.5 py-0.5 text-center border border-slate-200 rounded-md" />
              <span className="text-slate-500">주</span>
              {stdCount > 0 && standardsMap && (
                <span className="ml-2 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">성취기준 {stdCount}개</span>
              )}
            </div>
            <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold tabular-nums">
              {hours.originalHours} → {hours.plannedHours}차시 / -{hours.savedHours}절감
            </span>
          </div>

          <input type="text" value={theme.drivingQuestion || ''} onChange={(e) => patchField({ drivingQuestion: e.target.value })} placeholder="핵심 탐구 질문 입력" aria-label="핵심 탐구 질문" className="w-full px-2.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500" />
          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold">
            <button type="button" onClick={() => setStudioTab('SCHEDULE')} className={`px-3 py-1 rounded-md cursor-pointer tabular-nums ${studioTab === 'SCHEDULE' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              차시 편성표 ({schedule.length})
            </button>
            <button type="button" onClick={() => setStudioTab('FILES')} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md cursor-pointer ${studioTab === 'FILES' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              산출물 폴더
              {theme.driveFolderUrl && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-label="연결됨" />}
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {studioTab === 'SCHEDULE' && (
          <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-800 tabular-nums">차시 편성표 ({schedule.length}슬롯)</h3>
            <button type="button" onClick={() => setShowAddForm((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> 차시 추가
            </button>
          </div>

          {selectedSlotIds.length >= 2 && (
            <form onSubmit={handleMerge} className="p-3 rounded-xl bg-teal-50 border border-teal-300 space-y-2">
              <div className="text-xs font-bold text-teal-900 tabular-nums">선택한 {selectedSlotIds.length}개 차시 통합</div>
              <div className="grid grid-cols-[1fr_76px] gap-2">
                <input type="text" value={mergeForm.title} onChange={(e) => setMergeForm((f) => ({ ...f, title: e.target.value }))} placeholder="통합 차시 제목" className="px-2.5 py-1.5 text-xs bg-white border border-teal-200 rounded-md" />
                <input type="number" min={1} max={20} value={mergeForm.hours} onChange={(e) => setMergeForm((f) => ({ ...f, hours: Number(e.target.value) }))} aria-label="편성 시수" className="px-2 py-1.5 text-xs text-center tabular-nums bg-white border border-teal-200 rounded-md" />
              </div>
              <div className="flex items-center gap-2">
                <input type="text" value={mergeForm.note} onChange={(e) => setMergeForm((f) => ({ ...f, note: e.target.value }))} placeholder="통합 메모" className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-teal-200 rounded-md" />
                <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-md hover:bg-teal-700 cursor-pointer shrink-0">
                  <Merge className="w-3.5 h-3.5" /> 선택 차시 통합
                </button>
              </div>
            </form>
          )}

          {showAddForm && (
            <form onSubmit={handleAddCustom} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="grid grid-cols-[88px_1fr_70px] gap-2">
                <select value={addForm.kind} onChange={(e) => setAddForm((f) => ({ ...f, kind: e.target.value }))} aria-label="차시 종류" className="px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md">
                  <option value="INTRO">도입</option>
                  <option value="BRIDGE">브릿지</option>
                  <option value="PRESENTATION">발표</option>
                </select>
                <input type="text" required value={addForm.title} onChange={(e) => setAddForm((f) => ({ ...f, title: e.target.value }))} placeholder="차시 제목" className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
                <input type="number" min={1} max={10} value={addForm.hours} onChange={(e) => setAddForm((f) => ({ ...f, hours: Number(e.target.value) }))} aria-label="시수" className="px-2 py-1.5 text-xs text-center tabular-nums bg-white border border-slate-300 rounded-md" />
              </div>
              <div className="flex items-center gap-2">
                <input type="text" value={addForm.note} onChange={(e) => setAddForm((f) => ({ ...f, note: e.target.value }))} placeholder="활동 메모" className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
                <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer shrink-0">차시 삽입</button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {schedule.map((slot, idx) => {
              const kindInfo = KIND_META[slot.kind] || KIND_META.TEXTBOOK;
              const isCustom = slot.type === 'CUSTOM';
              const isMerged = slot.type === 'MERGED';
              const firstLesson = slot.sourceLessonIds?.length ? lessonMap.get(slot.sourceLessonIds[0]) : null;
              const checked = selectedSlotIds.includes(slot.slotId);
              return (
                <div key={slot.slotId} className={`px-3 py-2.5 flex items-start gap-2.5 text-xs ${checked ? 'bg-teal-50/50' : 'bg-white hover:bg-slate-50/80'}`}>
                  <input type="checkbox" disabled={isCustom} checked={checked} onChange={() => toggleSlot(slot.slotId)} aria-label={`${slot.title} 선택`} className="mt-0.5 rounded border-slate-300 disabled:opacity-30 cursor-pointer" />
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${kindInfo.className}`}>{kindInfo.label}</span>
                      {!isMerged && firstLesson?.subject && (
                        <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[firstLesson.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>{firstLesson.subject}</span>
                      )}
                      {isMerged && <span className="text-[10px] text-teal-700 font-medium tabular-nums">{slot.sourceLessonIds.length}개 병합</span>}
                      <span className="ml-auto text-[11px] font-semibold text-slate-600 tabular-nums shrink-0">{slot.hours}차시</span>
                    </div>
                    <div className="font-medium text-slate-900 leading-snug">{slot.title}</div>
                    {slot.note && <div className="text-[11px] text-slate-500">{slot.note}</div>}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button type="button" disabled={idx === 0} onClick={() => commitSchedule(moveScheduleSlot(schedule, slot.slotId, -1))} aria-label="위로 이동" className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" disabled={idx === schedule.length - 1} onClick={() => commitSchedule(moveScheduleSlot(schedule, slot.slotId, 1))} aria-label="아래로 이동" className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                    {isMerged && (
                      <button type="button" onClick={() => commitSchedule(unmergeScheduleSlot(schedule, slot.slotId, lessonMap))} aria-label="통합 해제" title="통합 해제" className="p-1 text-teal-600 hover:text-teal-900 cursor-pointer"><Split className="w-3.5 h-3.5" /></button>
                    )}
                    {slot.type === 'SINGLE' && (
                      <button type="button" onClick={() => handleHold(slot.slotId)} aria-label="보류" title="보류" className="p-1 text-slate-400 hover:text-amber-700 cursor-pointer"><PauseCircle className="w-3.5 h-3.5" /></button>
                    )}
                    {isCustom && (
                      <button type="button" onClick={() => commitSchedule(removeCustomSlot(schedule, slot.slotId))} aria-label="차시 삭제" title="차시 삭제" className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {omittedIds.length > 0 && (
            <section className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="text-xs font-bold text-amber-900 tabular-nums">보류 차시 ({omittedIds.length}개)</div>
              <div className="space-y-1.5">
                {omittedIds.map((lid) => {
                  const les = lessonMap.get(lid);
                  return (
                    <div key={lid} className="flex items-center justify-between gap-2 text-xs bg-white px-2.5 py-1.5 rounded-lg border border-amber-200">
                      <span className="truncate text-slate-800">{les ? `${les.subject} · ${les.title}` : lid}</span>
                      <button type="button" onClick={() => handleRestore(lid)} className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-amber-900 bg-amber-100 rounded hover:bg-amber-200 cursor-pointer shrink-0">
                        <Undo2 className="w-3 h-3" /> 복원
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          </>
          )}

          {studioTab === 'FILES' && (
          <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800">산출물 폴더</h3>
              {theme.driveFolderUrl ? (
                <div className="flex items-center gap-1.5">
                  <button type="button" disabled={!bridgeConnected || filesLoading} onClick={() => loadFiles(theme.driveFolderId)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer">
                    <RefreshCw className={`w-3 h-3 ${filesLoading ? 'animate-spin' : ''}`} /> 파일 새로고침
                  </button>
                  <a href={theme.driveFolderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100">
                    드라이브 폴더 열기 <ExternalLink className="w-3 h-3" />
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
            {theme.driveFolderUrl && (
              <div className="space-y-1">
                {filesLoading ? (
                  <div className="text-xs text-slate-500">목록 불러오는 중...</div>
                ) : folderFiles.length === 0 ? (
                  <div className="text-xs text-slate-500">등록된 산출물 파일이 없습니다.</div>
                ) : folderFiles.map((file) => (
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
