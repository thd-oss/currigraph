import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Wrench,
  BookOpen,
  Layers,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  ExternalLink,
  FolderKanban,
} from 'lucide-react';
import {
  TOTAL_WEEKS,
  SUBJECT_BADGE_STYLE,
  isEdgeInConflict,
  buildThemeDraft,
  buildAntigravityThemePrompt,
} from '../utils/graphLogic.js';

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

  const [bridgeDraftEdgeId, setBridgeDraftEdgeId] = useState(null);
  const [bridgeText, setBridgeText] = useState('');

  const checkedUnits = useMemo(
    () => checkedUnitIds.map((id) => unitMap.get(id)).filter(Boolean),
    [checkedUnitIds, unitMap]
  );
  const [themeForm, setThemeForm] = useState({
    title: '',
    drivingQuestion: '',
    plannedWeekStart: 21,
    plannedWeekEnd: 24,
    savedHours: 2,
    sequenceMemo: '',
    alignUnitWeeks: false,
  });
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (checkedUnits.length >= 2) {
      const draft = buildThemeDraft(checkedUnits, standardsMap);
      if (draft) {
        setThemeForm((prev) => ({ ...prev, ...draft }));
      }
    }
  }, [checkedUnitIds, checkedUnits, standardsMap]);

  const activeConflicts = useMemo(
    () => edges.filter((e) => isEdgeInConflict(e, unitMap)),
    [edges, unitMap]
  );

  const resolvedOrValidRequires = useMemo(
    () => edges.filter((e) => e.type === 'REQUIRES' && !isEdgeInConflict(e, unitMap)),
    [edges, unitMap]
  );

  const openBridgeEditor = (edge) => {
    const tUnit = unitMap.get(edge.targetUnitId);
    const concept = conceptsMap.get(edge.conceptIds?.[0]);
    const reqDetail = tUnit?.requiresConcepts?.find((rc) =>
      (edge.conceptIds || []).includes(rc.conceptId)
    );
    const defaultMemo =
      edge.resolution?.bridgeMemo ||
      `${tUnit?.subject} "${tUnit?.title}" ${reqDetail?.evidencePages?.[0] || ''}쪽 수업 직전 15분: [${concept?.canonicalName}] 핵심 원리 사전 브릿지 활동 지도`;
    setBridgeDraftEdgeId(edge.id);
    setBridgeText(defaultMemo);
  };

  const handleCopyPrompt = async () => {
    if (checkedUnits.length < 2) return;
    const text = buildAntigravityThemePrompt(checkedUnits, standardsMap);
    await navigator.clipboard.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  const handleSaveTheme = (e) => {
    e.preventDefault();
    if (checkedUnits.length < 2 || !themeForm.title.trim()) return;
    onCreateTheme(
      {
        id: `THEME_${Date.now()}`,
        title: themeForm.title.trim(),
        drivingQuestion: themeForm.drivingQuestion.trim(),
        plannedWeekStart: Number(themeForm.plannedWeekStart),
        plannedWeekEnd: Number(themeForm.plannedWeekEnd),
        unitIds: checkedUnitIds,
        savedHours: Number(themeForm.savedHours) || 0,
        sequenceMemo: themeForm.sequenceMemo.trim(),
        color: '#0D9488',
      },
      themeForm.alignUnitWeeks
    );
  };

  return (
    <aside className="w-full lg:w-[390px] shrink-0 bg-white border border-slate-200 rounded-xl flex flex-col h-full overflow-hidden">
      <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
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
          <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-red-100 text-red-700">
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
          <BookOpen className="w-3.5 h-3.5 text-blue-600" />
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
            <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-teal-100 text-teal-800">
              {checkedUnitIds.length}
            </span>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'CONFLICTS' && (
          <>
            {activeConflicts.length === 0 ? (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>현재 모든 교과 간 선수 학습 위계가 순방향으로 정렬되어 있습니다.</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  미해결 위계 역전 ({activeConflicts.length}건)
                </div>

                {activeConflicts.map((edge) => {
                  const sUnit = unitMap.get(edge.sourceUnitId);
                  const tUnit = unitMap.get(edge.targetUnitId);
                  if (!sUnit || !tUnit) return null;

                  const reqInfo = tUnit.requiresConcepts?.find((rc) =>
                    (edge.conceptIds || []).includes(rc.conceptId)
                  );
                  const duration = sUnit.plannedWeekEnd - sUnit.plannedWeekStart;
                  const targetEarlyStart = Math.max(1, tUnit.plannedWeekStart - duration - 1);
                  const targetEarlyEnd = targetEarlyStart + duration;
                  const isSelected = selectedEdgeId === edge.id;

                  return (
                    <div
                      key={edge.id}
                      className={`p-3 rounded-lg border space-y-2.5 ${
                        isSelected
                          ? 'bg-red-50/70 border-red-500 ring-1 ring-red-500'
                          : 'bg-red-50/40 border-red-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-red-700 tabular-nums">
                          {sUnit.subject}({sUnit.plannedWeekStart}주) → {tUnit.subject}(
                          {tUnit.plannedWeekStart}주) ·{' '}
                          {sUnit.plannedWeekStart - tUnit.plannedWeekStart}주 역전
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-red-100 text-red-800 rounded">
                          필수 선수
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">{edge.rationale}</p>

                      {reqInfo && (
                        <div className="p-2 rounded bg-white border border-red-100 text-[11px] text-slate-600 space-y-1">
                          <div className="font-semibold text-slate-800">
                            교과서 근거: {tUnit.subject} {reqInfo.evidencePages?.join('~')}쪽 (
                            {reqInfo.visualType})
                          </div>
                          <div>시각 자료: {reqInfo.visualDescription}</div>
                          <div>학생 요구 과업: {reqInfo.studentTask}</div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onCommitUnitWeeks(sUnit.id, targetEarlyStart, targetEarlyEnd);
                            onUpdateEdgeResolution(edge.id, 'reordered', null);
                          }}
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 cursor-pointer tabular-nums"
                        >
                          {sUnit.subject} 단원을 {targetEarlyStart}~{targetEarlyEnd}주로 당기기
                        </button>

                        <button
                          type="button"
                          onClick={() => openBridgeEditor(edge)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-md hover:bg-amber-200 cursor-pointer"
                        >
                          <Wrench className="w-3 h-3" />
                          15분 브릿지 삽입
                        </button>

                        <button
                          type="button"
                          onClick={() => onUpdateEdgeResolution(edge.id, 'ignored', null)}
                          className="px-2 py-1.5 text-[11px] text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          예외 승인
                        </button>
                      </div>

                      {bridgeDraftEdgeId === edge.id && (
                        <div className="pt-2 space-y-2 border-t border-red-200">
                          <textarea
                            rows={2}
                            value={bridgeText}
                            onChange={(e) => setBridgeText(e.target.value)}
                            className="w-full p-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setBridgeDraftEdgeId(null)}
                              className="px-2.5 py-1 text-xs text-slate-600 bg-white border border-slate-200 rounded cursor-pointer"
                            >
                              취소
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateEdgeResolution(edge.id, 'bridged', bridgeText.trim());
                                setBridgeDraftEdgeId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-amber-600 rounded hover:bg-amber-700 cursor-pointer"
                            >
                              브릿지 적용 저장
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 space-y-2">
              <div className="text-xs font-semibold text-slate-500">
                정상·해결된 선수 관계 ({resolvedOrValidRequires.length}건)
              </div>
              {resolvedOrValidRequires.map((edge) => {
                const sUnit = unitMap.get(edge.sourceUnitId);
                const tUnit = unitMap.get(edge.targetUnitId);
                if (!sUnit || !tUnit) return null;
                const mode = edge.resolution?.mode;

                return (
                  <div
                    key={edge.id}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800 tabular-nums">
                        {sUnit.subject}({sUnit.plannedWeekStart}주) → {tUnit.subject}(
                        {tUnit.plannedWeekStart}주)
                      </span>
                      {(mode === 'bridged' || mode === 'ignored') && (
                        <button
                          type="button"
                          onClick={() => onUpdateEdgeResolution(edge.id, 'unresolved', null)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> 복구
                        </button>
                      )}
                    </div>
                    {mode === 'bridged' && edge.resolution?.bridgeMemo && (
                      <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                        브릿지: {edge.resolution.bridgeMemo}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'UNIT' && selectedUnit && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span
                  className={`px-2 py-0.5 text-xs font-semibold rounded border ${
                    SUBJECT_BADGE_STYLE[selectedUnit.subject]
                  }`}
                >
                  {selectedUnit.subject} {selectedUnit.semester}학기 {selectedUnit.unitNumber}단원
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  {selectedUnit.totalHours}차시
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{selectedUnit.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{selectedUnit.unitSummary}</p>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">재구성 배치 주차</span>
                {selectedUnit.plannedWeekStart !== selectedUnit.defaultWeekStart && (
                  <button
                    type="button"
                    onClick={() =>
                      onCommitUnitWeeks(
                        selectedUnit.id,
                        selectedUnit.defaultWeekStart,
                        selectedUnit.defaultWeekEnd
                      )
                    }
                    className="text-[11px] text-blue-600 hover:underline cursor-pointer tabular-nums"
                  >
                    기본 주차({selectedUnit.defaultWeekStart}~{selectedUnit.defaultWeekEnd}주) 복원
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  시작 주차
                  <input
                    type="number"
                    min={1}
                    max={TOTAL_WEEKS}
                    value={selectedUnit.plannedWeekStart}
                    onChange={(e) => {
                      const nextStart = Math.max(
                        1,
                        Math.min(TOTAL_WEEKS, Number(e.target.value) || 1)
                      );
                      const span = selectedUnit.plannedWeekEnd - selectedUnit.plannedWeekStart;
                      onCommitUnitWeeks(
                        selectedUnit.id,
                        nextStart,
                        Math.min(TOTAL_WEEKS, nextStart + span)
                      );
                    }}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  종료 주차
                  <input
                    type="number"
                    min={selectedUnit.plannedWeekStart}
                    max={TOTAL_WEEKS}
                    value={selectedUnit.plannedWeekEnd}
                    onChange={(e) => {
                      const nextEnd = Math.max(
                        selectedUnit.plannedWeekStart,
                        Math.min(
                          TOTAL_WEEKS,
                          Number(e.target.value) || selectedUnit.plannedWeekStart
                        )
                      );
                      onCommitUnitWeeks(selectedUnit.id, selectedUnit.plannedWeekStart, nextEnd);
                    }}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">국가수준 성취기준·내용요소</div>
              {selectedUnit.standardIds.map((sid) => {
                const std = standardsMap.get(sid);
                if (!std) return null;
                const docUrl =
                  std.driveUrl ||
                  sources?.curriculumDocs?.find((d) => d.subject === std.subject)?.driveUrl;
                return (
                  <div
                    key={sid}
                    className="p-3 rounded-lg border border-slate-200 bg-white space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-blue-700">
                        {std.id} · {std.domain}
                      </div>
                      {docUrl && (
                        <a
                          href={docUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-600 hover:text-blue-700 shrink-0"
                        >
                          원문
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-slate-800 leading-relaxed">{std.text}</p>
                    <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded whitespace-pre-line leading-relaxed">
                      핵심 아이디어: {std.coreIdea}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {(std.elements?.knowledge || []).map((k) => (
                        <span
                          key={k}
                          className="px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-700 rounded"
                        >
                          지식: {k}
                        </span>
                      ))}
                      {(std.elements?.process || []).map((p) => (
                        <span
                          key={p}
                          className="px-1.5 py-0.5 text-[10px] bg-blue-50 text-blue-700 rounded"
                        >
                          기능: {p}
                        </span>
                      ))}
                      {(std.elements?.value || []).map((v) => (
                        <span
                          key={v}
                          className="px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 rounded"
                        >
                          태도: {v}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">단원 차시 구성</div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {(selectedUnit.lessons || []).map((les) => (
                  <div
                    key={les.lessonNo}
                    className="px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-800">
                      <strong className="tabular-nums text-slate-500 mr-1.5">
                        {les.lessonNo}차시
                      </strong>
                      {les.title}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {les.pages?.join('~')}쪽
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'THEME' && (
          <div className="space-y-4">
            {checkedUnits.length < 2 ? (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                타임라인 카드 좌측의 체크박스를 눌러 <strong>2개 이상의 교과 단원</strong>을
                선택하면 성취기준을 모아 통합 수업 블록을 생성할 수 있습니다.
              </div>
            ) : (
              <form
                onSubmit={handleSaveTheme}
                className="p-3.5 rounded-lg border border-teal-300 bg-teal-50/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-900">
                    선택 단원 ({checkedUnits.length}개) 통합 설계
                  </span>
                  <button
                    type="button"
                    onClick={onClearCheckedUnits}
                    className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    선택 해제
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {checkedUnits.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onSelectUnit(u.id)}
                      className="px-2 py-0.5 text-[11px] font-medium bg-white border border-teal-200 rounded text-slate-800 cursor-pointer"
                    >
                      {u.subject} · {u.title}
                    </button>
                  ))}
                </div>

                <label className="block text-[11px] font-medium text-slate-700">
                  통합 프로젝트 주제명
                  <input
                    type="text"
                    required
                    value={themeForm.title}
                    onChange={(e) => setThemeForm({ ...themeForm, title: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block text-[11px] font-medium text-slate-700">
                  핵심 탐구 질문 (Driving Question)
                  <textarea
                    rows={2}
                    value={themeForm.drivingQuestion}
                    onChange={(e) =>
                      setThemeForm({ ...themeForm, drivingQuestion: e.target.value })
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] text-slate-700">
                    시작 주차
                    <input
                      type="number"
                      min={1}
                      max={TOTAL_WEEKS}
                      value={themeForm.plannedWeekStart}
                      onChange={(e) =>
                        setThemeForm({ ...themeForm, plannedWeekStart: Number(e.target.value) })
                      }
                      className="mt-1 w-full px-2 py-1 text-xs tabular-nums bg-white border border-slate-300 rounded"
                    />
                  </label>
                  <label className="text-[11px] text-slate-700">
                    종료 주차
                    <input
                      type="number"
                      min={themeForm.plannedWeekStart}
                      max={TOTAL_WEEKS}
                      value={themeForm.plannedWeekEnd}
                      onChange={(e) =>
                        setThemeForm({ ...themeForm, plannedWeekEnd: Number(e.target.value) })
                      }
                      className="mt-1 w-full px-2 py-1 text-xs tabular-nums bg-white border border-slate-300 rounded"
                    />
                  </label>
                  <label className="text-[11px] text-slate-700">
                    절감 시수
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={themeForm.savedHours}
                      onChange={(e) =>
                        setThemeForm({ ...themeForm, savedHours: Number(e.target.value) })
                      }
                      className="mt-1 w-full px-2 py-1 text-xs tabular-nums bg-white border border-slate-300 rounded"
                    />
                  </label>
                </div>

                <label className="block text-[11px] font-medium text-slate-700">
                  차시 통합 운영 흐름 메모
                  <textarea
                    rows={3}
                    value={themeForm.sequenceMemo}
                    onChange={(e) => setThemeForm({ ...themeForm, sequenceMemo: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={themeForm.alignUnitWeeks}
                    onChange={(e) =>
                      setThemeForm({ ...themeForm, alignUnitWeeks: e.target.checked })
                    }
                  />
                  <span>저장 시 선택 단원들의 시작 주차를 통합 블록 주차로 함께 정렬</span>
                </label>

                <div className="flex flex-col gap-1.5 pt-1">
                  <button
                    type="submit"
                    className="w-full py-2 text-xs font-semibold text-white bg-teal-600 rounded-md hover:bg-teal-700 cursor-pointer"
                  >
                    통합 수업 블록 저장
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="w-full py-1.5 px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>안티그래비티 지시문이 복사되었습니다</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>안티그래비티 심화 설계 프롬프트 복사</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                저장된 통합 수업 블록 ({themes.length}개)
              </div>
              {themes.map((th) => {
                const isHighlighted = highlightedThemeId === th.id;
                return (
                  <div
                    key={th.id}
                    onClick={() => onHighlightTheme(isHighlighted ? null : th.id)}
                    className={`p-3 rounded-lg border space-y-2 cursor-pointer transition-colors ${
                      isHighlighted
                        ? 'bg-teal-50 border-teal-500'
                        : 'bg-white border-slate-200 hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">{th.title}</div>
                        <div className="text-[11px] text-teal-700 font-medium tabular-nums">
                          {th.plannedWeekStart}~{th.plannedWeekEnd}주 · 중복 {th.savedHours}차시 절감
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTheme(th.id);
                        }}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        title="통합 블록 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{th.drivingQuestion}</p>
                    <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded leading-relaxed">
                      {th.sequenceMemo}
                    </p>
                    {onOpenProjectStudio && (
                      <div className="flex justify-end pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenProjectStudio(th.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 cursor-pointer"
                        >
                          <FolderKanban className="w-3.5 h-3.5" />
                          차시 통합 스튜디오
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
