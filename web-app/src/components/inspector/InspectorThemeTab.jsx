import React, { useEffect, useState } from 'react';
import { Trash2, FolderKanban } from 'lucide-react';
import { TOTAL_WEEKS, buildThemeDraft } from '../../utils/graphLogic.js';
import SubjectDot from '../ui/SubjectDot.jsx';

export default function InspectorThemeTab({
  checkedUnits = [],
  checkedUnitIds = [],
  standardsMap,
  themes = [],
  highlightedThemeId,
  onSelectUnit,
  onCreateTheme,
  onDeleteTheme,
  onHighlightTheme,
  onClearCheckedUnits,
  onOpenProjectStudio,
}) {
  const [themeForm, setThemeForm] = useState({
    title: '',
    drivingQuestion: '',
    plannedWeekStart: 21,
    plannedWeekEnd: 24,
    savedHours: 2,
    sequenceMemo: '',
    alignUnitWeeks: false,
  });

  useEffect(() => {
    if (checkedUnits.length >= 2) {
      const draft = buildThemeDraft(checkedUnits, standardsMap);
      if (draft) {
        setThemeForm((prev) => ({ ...prev, ...draft }));
      }
    }
  }, [checkedUnitIds, checkedUnits, standardsMap]);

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
    <div className="space-y-4">
      {checkedUnits.length < 2 ? (
        <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] text-xs text-slate-600 leading-relaxed">
          타임라인 카드 좌측의 체크박스로 <strong>2개 이상의 교과 단원</strong>을 선택하면
          통합 수업 블록을 구성할 수 있습니다.
        </div>
      ) : (
        <form
          onSubmit={handleSaveTheme}
          className="p-3.5 rounded-lg border border-teal-500/40 bg-white space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 tabular-nums">
              선택 단원 {checkedUnits.length}개 통합
            </span>
            <button
              type="button"
              onClick={onClearCheckedUnits}
              className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              선택 해제
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {checkedUnits.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectUnit(u.id)}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[var(--bg-subtle)] rounded text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <SubjectDot subject={u.subject} suffix={`· ${u.title}`} />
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
              className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-[var(--border-strong)] rounded-md"
            />
          </label>

          <label className="block text-[11px] font-medium text-slate-700">
            핵심 탐구 질문
            <textarea
              rows={2}
              value={themeForm.drivingQuestion}
              onChange={(e) =>
                setThemeForm({ ...themeForm, drivingQuestion: e.target.value })
              }
              className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-[var(--border-strong)] rounded-md"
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
                className="mt-1 w-full px-2 py-1 text-xs tabular-nums bg-white border border-[var(--border-strong)] rounded"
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
                className="mt-1 w-full px-2 py-1 text-xs tabular-nums bg-white border border-[var(--border-strong)] rounded"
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
                className="mt-1 w-full px-2 py-1 text-xs tabular-nums bg-white border border-[var(--border-strong)] rounded"
              />
            </label>
          </div>

          <details className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-2 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-700 select-none">
              세부 운영 설정
            </summary>
            <div className="mt-2 space-y-2">
              <label className="block text-[11px] font-medium text-slate-700">
                차시 통합 운영 흐름 메모
                <textarea
                  rows={3}
                  value={themeForm.sequenceMemo}
                  onChange={(e) => setThemeForm({ ...themeForm, sequenceMemo: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-[var(--border-hairline)] rounded-md"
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
                <span>저장 시 선택 단원 주차를 통합 블록 주차로 정렬</span>
              </label>
            </div>
          </details>

          <button
            type="submit"
            className="cg-press w-full py-2 text-xs font-semibold text-white bg-[var(--accent-solid)] rounded-lg hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            통합 프로젝트 저장
          </button>
        </form>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">저장된 통합 수업 블록</span>
          <span className="text-[11px] text-slate-400 tabular-nums">{themes.length}개</span>
        </div>
        <div className="divide-y divide-slate-100 border border-[var(--border-hairline)] rounded-lg bg-white overflow-hidden">
          {themes.map((th) => {
            const isHighlighted = highlightedThemeId === th.id;
            return (
              <div
                key={th.id}
                onClick={() => onHighlightTheme(isHighlighted ? null : th.id)}
                className={`p-3 space-y-1.5 cursor-pointer transition-colors ${
                  isHighlighted
                    ? 'bg-teal-50/45 border-l-2 border-l-[var(--accent-solid)]'
                    : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900 leading-snug">
                      {th.title}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {th.plannedWeekStart}~{th.plannedWeekEnd}주 · 중복 {th.savedHours}차시 절감
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTheme(th.id);
                    }}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    title="통합 블록 삭제"
                    aria-label={`${th.title} 삭제`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {th.drivingQuestion && (
                  <p className="text-xs text-slate-600 leading-relaxed">{th.drivingQuestion}</p>
                )}
                {onOpenProjectStudio && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenProjectStudio(th.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-700 rounded hover:bg-teal-50 cursor-pointer"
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
    </div>
  );
}
