import React from 'react';
import { ExternalLink } from 'lucide-react';
import { TOTAL_WEEKS } from '../../utils/graphLogic.js';
import SubjectDot from '../ui/SubjectDot.jsx';

export default function InspectorUnitTab({
  selectedUnit,
  standardsMap,
  sources,
  onCommitUnitWeeks,
}) {
  if (!selectedUnit) {
    return (
      <div className="p-4 text-xs text-slate-500 bg-[var(--bg-subtle)] rounded-lg">
        단원을 선택하면 성취기준과 차시 구성을 확인할 수 있습니다.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <SubjectDot
            subject={selectedUnit.subject}
            suffix={`${selectedUnit.semester}학기 ${selectedUnit.unitNumber}단원`}
            className="text-xs font-semibold text-slate-800"
          />
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {selectedUnit.totalHours}차시
          </span>
        </div>
        <h3 className="text-[15px] font-bold text-slate-900 leading-snug">{selectedUnit.title}</h3>
        <p className="text-xs text-slate-600 leading-relaxed">{selectedUnit.unitSummary}</p>
      </div>

      <div className="p-3 rounded-lg bg-[var(--bg-subtle)] space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">배치 주차</span>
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
              className="text-[11px] text-teal-700 hover:underline cursor-pointer tabular-nums font-medium"
            >
              기본({selectedUnit.defaultWeekStart}~{selectedUnit.defaultWeekEnd}주) 복원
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
              className="mt-1 w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-[var(--border-hairline)] rounded-md"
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
              className="mt-1 w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-[var(--border-hairline)] rounded-md"
            />
          </label>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-800">성취기준·내용요소</div>
        <div className="divide-y divide-slate-100 border border-[var(--border-hairline)] rounded-lg bg-white overflow-hidden">
          {selectedUnit.standardIds.map((sid) => {
            const std = standardsMap.get(sid);
            if (!std) return null;
            const docUrl =
              std.driveUrl ||
              sources?.curriculumDocs?.find((d) => d.subject === std.subject)?.driveUrl;
            const rows = [
              ['지식·이해', std.elements?.knowledge],
              ['과정·기능', std.elements?.process],
              ['가치·태도', std.elements?.value],
            ].filter(([, list]) => Array.isArray(list) && list.length > 0);

            return (
              <div key={sid} className="p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-slate-900 tabular-nums">
                    {std.id}
                    {std.domain && (
                      <span className="ml-1.5 font-normal text-slate-500">· {std.domain}</span>
                    )}
                  </div>
                  {docUrl && (
                    <a
                      href={docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-teal-700 hover:underline shrink-0"
                    >
                      원문
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-slate-800 leading-relaxed">{std.text}</p>
                {std.coreIdea && (
                  <p className="text-[11px] text-slate-600 bg-[var(--bg-subtle)] p-2 rounded whitespace-pre-line leading-relaxed">
                    {std.coreIdea}
                  </p>
                )}
                {rows.length > 0 && (
                  <dl className="space-y-1 text-[11px] pt-0.5">
                    {rows.map(([label, list]) => (
                      <div key={label} className="flex gap-2">
                        <dt className="w-14 shrink-0 font-semibold text-slate-500">{label}</dt>
                        <dd className="text-slate-700 leading-relaxed">{list.join(' · ')}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-slate-800">단원 차시 구성</div>
        <div className="divide-y divide-slate-100 border border-[var(--border-hairline)] rounded-lg bg-white overflow-hidden">
          {(selectedUnit.lessons || []).map((les) => (
            <div key={les.lessonNo} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-800 min-w-0 truncate">
                <strong className="tabular-nums text-slate-400 font-medium mr-2">
                  {les.lessonNo}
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
  );
}
