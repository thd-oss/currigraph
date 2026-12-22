import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Wrench,
} from 'lucide-react';

export default function InspectorConflictList({
  activeConflicts = [],
  resolvedOrValidRequires = [],
  unitMap,
  conceptsMap,
  selectedEdgeId,
  onCommitUnitWeeks,
  onUpdateEdgeResolution,
}) {
  const [expandedEdgeId, setExpandedEdgeId] = useState(null);
  const [bridgeDraftEdgeId, setBridgeDraftEdgeId] = useState(null);
  const [bridgeText, setBridgeText] = useState('');

  useEffect(() => {
    if (selectedEdgeId && activeConflicts.some((e) => e.id === selectedEdgeId)) {
      setExpandedEdgeId(selectedEdgeId);
    }
  }, [selectedEdgeId, activeConflicts]);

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

  return (
    <>
      {activeConflicts.length === 0 ? (
        <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] text-xs text-slate-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>모든 교과 간 선수 학습 위계가 순방향으로 정렬되어 있습니다.</span>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">
              미해결 위계 역전
            </span>
            <span className="text-[11px] font-semibold text-red-700 tabular-nums">
              {activeConflicts.length}건
            </span>
          </div>

          <div className="rounded-lg border border-[var(--border-hairline)] bg-white divide-y divide-slate-100 overflow-hidden">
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
              const delta = sUnit.plannedWeekStart - tUnit.plannedWeekStart;
              const isExpanded = expandedEdgeId === edge.id;

              return (
                <div key={edge.id}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      setExpandedEdgeId((cur) => (cur === edge.id ? null : edge.id));
                      setBridgeDraftEdgeId(null);
                    }}
                    className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isExpanded ? 'bg-[var(--bg-subtle)]' : 'bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-slate-900 tabular-nums truncate flex-1">
                        {sUnit.subject}({sUnit.plannedWeekStart}주) → {tUnit.subject}({tUnit.plannedWeekStart}주)
                      </span>
                      <span className="text-[11px] font-semibold text-red-700 tabular-nums shrink-0">
                        {delta}주 역전
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </div>
                    {!isExpanded && (
                      <p className="pl-3.5 mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                        {edge.rationale}
                      </p>
                    )}
                  </button>

                  {isExpanded && (
                    <div className="bg-[var(--bg-subtle)] border-l-2 border-l-red-500 px-3.5 pb-3.5 pt-1 space-y-3 text-xs">
                      <p className="text-slate-700 leading-relaxed">{edge.rationale}</p>

                      {reqInfo && (
                        <dl className="space-y-1.5 text-[11px] border-t border-slate-200/80 pt-2.5">
                          <div className="flex gap-2">
                            <dt className="w-14 shrink-0 font-semibold text-slate-500">근거 쪽수</dt>
                            <dd className="text-slate-700">
                              {tUnit.subject} {reqInfo.evidencePages?.join('~')}쪽 ({reqInfo.visualType})
                            </dd>
                          </div>
                          {reqInfo.visualDescription && (
                            <div className="flex gap-2">
                              <dt className="w-14 shrink-0 font-semibold text-slate-500">시각 자료</dt>
                              <dd className="text-slate-700">{reqInfo.visualDescription}</dd>
                            </div>
                          )}
                          {reqInfo.studentTask && (
                            <div className="flex gap-2">
                              <dt className="w-14 shrink-0 font-semibold text-slate-500">요구 과업</dt>
                              <dd className="text-slate-700">{reqInfo.studentTask}</dd>
                            </div>
                          )}
                        </dl>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            onCommitUnitWeeks(sUnit.id, targetEarlyStart, targetEarlyEnd);
                            onUpdateEdgeResolution(edge.id, 'reordered', null);
                          }}
                          className="cg-press px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[var(--accent-solid)] rounded-md hover:bg-[var(--accent-hover)] cursor-pointer tabular-nums"
                        >
                          {sUnit.subject} {targetEarlyStart}~{targetEarlyEnd}주로 당기기
                        </button>
                        <button
                          type="button"
                          onClick={() => openBridgeEditor(edge)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-[var(--border-strong)] rounded-md hover:bg-slate-50 cursor-pointer"
                        >
                          <Wrench className="w-3 h-3 text-amber-600" />
                          15분 브릿지
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateEdgeResolution(edge.id, 'ignored', null)}
                          className="px-2 py-1.5 text-[11px] font-medium text-slate-600 rounded-md hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                        >
                          예외 승인
                        </button>
                      </div>

                      {bridgeDraftEdgeId === edge.id && (
                        <div className="pt-2 space-y-2 border-t border-slate-200/80">
                          <textarea
                            rows={2}
                            value={bridgeText}
                            onChange={(e) => setBridgeText(e.target.value)}
                            className="w-full p-2 text-xs bg-white border border-[var(--border-strong)] rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setBridgeDraftEdgeId(null)}
                              className="px-2.5 py-1 text-xs text-slate-600 bg-white border border-[var(--border-hairline)] rounded cursor-pointer"
                            >
                              취소
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateEdgeResolution(edge.id, 'bridged', bridgeText.trim());
                                setBridgeDraftEdgeId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
                            >
                              브릿지 저장
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {resolvedOrValidRequires.length > 0 && (
        <details className="rounded-lg border border-[var(--border-hairline)] bg-white overflow-hidden">
          <summary className="px-3 py-2.5 text-xs font-medium text-slate-600 cursor-pointer select-none hover:bg-slate-50 flex items-center justify-between">
            <span>정상·해결된 선수 관계</span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {resolvedOrValidRequires.length}건
            </span>
          </summary>
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {resolvedOrValidRequires.map((edge) => {
              const sUnit = unitMap.get(edge.sourceUnitId);
              const tUnit = unitMap.get(edge.targetUnitId);
              if (!sUnit || !tUnit) return null;
              const mode = edge.resolution?.mode;

              return (
                <div key={edge.id} className="px-3 py-2 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-700 tabular-nums">
                      {sUnit.subject}({sUnit.plannedWeekStart}주) → {tUnit.subject}({tUnit.plannedWeekStart}주)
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
                    <div className="text-[11px] text-amber-800 bg-amber-50/70 rounded px-2 py-1">
                      브릿지: {edge.resolution.bridgeMemo}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </details>
      )}
    </>
  );
}
