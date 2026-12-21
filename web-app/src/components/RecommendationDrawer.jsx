import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Compass, CheckCircle2, FolderKanban } from 'lucide-react';
import { SUBJECT_BADGE_STYLE } from '../utils/graphLogic.js';
import { computeInstantGraphSuggestions } from '../utils/coverageEngine.js';

const SEMESTER_FILTERS = [
  { key: 'ALL', label: '전체' },
  { key: '1', label: '1학기' },
  { key: '2', label: '2학기' },
];

const CATEGORY_FILTERS = ['전체', '사회정서·인성', '주제융합', '역전해소', '지역화'];

const CATEGORY_BADGE_STYLE = {
  '사회정서·인성': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  주제융합: 'bg-teal-50 text-teal-800 border-teal-200',
  역전해소: 'bg-red-50 text-red-700 border-red-200',
  지역화: 'bg-amber-50 text-amber-800 border-amber-200',
};

function RecommendationCard({
  rec,
  unitMap,
  adoptedTheme,
  isInstant,
  onPreviewUnitIds,
  onAdoptRecommendation,
  onOpenProjectStudio,
}) {
  const uniqueSubjects = useMemo(() => {
    const seen = new Set();
    for (const id of rec.unitIds || []) {
      const unit = unitMap.get(id);
      if (unit?.subject) seen.add(unit.subject);
    }
    return [...seen];
  }, [rec.unitIds, unitMap]);

  const weekStart = rec.recommendedWeekStart ?? rec.plannedWeekStart ?? 1;
  const weekEnd = rec.recommendedWeekEnd ?? rec.plannedWeekEnd ?? weekStart;
  const savedHours = rec.expectedSavedHours ?? rec.savedHours ?? 0;
  const catStyle =
    CATEGORY_BADGE_STYLE[rec.category] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <article
      onMouseEnter={() => onPreviewUnitIds?.(rec.unitIds || [])}
      onMouseLeave={() => onPreviewUnitIds?.([])}
      className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
        isInstant
          ? 'bg-teal-50/40 border-teal-200 hover:border-teal-400'
          : 'bg-white border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {rec.semester && (
            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-slate-100 text-slate-700 tabular-nums">
              {rec.semester}학기
            </span>
          )}
          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border ${catStyle}`}>
            {rec.category}
          </span>
          {adoptedTheme && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" />
              채택됨
            </span>
          )}
        </div>
        <span className="text-[11px] font-semibold text-teal-700 tabular-nums shrink-0">
          {weekStart}~{weekEnd}주 · -{savedHours}차시
        </span>
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-bold text-slate-900 leading-snug">{rec.title}</h3>
        {rec.drivingQuestion && (
          <p className="text-xs text-slate-600 leading-relaxed">{rec.drivingQuestion}</p>
        )}
      </div>

      {uniqueSubjects.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {uniqueSubjects.map((subject) => (
            <span
              key={subject}
              className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${
                SUBJECT_BADGE_STYLE[subject] || 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {subject}
            </span>
          ))}
          <span className="text-[11px] text-slate-500 ml-1 tabular-nums">
            {(rec.unitIds || []).length}개 단원
          </span>
        </div>
      )}

      {rec.rationale && (
        <p className="text-[11px] text-slate-600 bg-[var(--bg-subtle)] rounded-lg p-2.5 leading-relaxed">
          {rec.rationale}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-0.5">
        {adoptedTheme ? (
          <button
            type="button"
            onClick={() => onOpenProjectStudio?.(adoptedTheme.id)}
            className="cg-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <FolderKanban className="w-3.5 h-3.5 text-teal-600" />
            스튜디오 열기
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onAdoptRecommendation?.(rec)}
            className="cg-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-300 rounded-lg hover:bg-[var(--accent-solid)] hover:text-white hover:border-[var(--accent-solid)] cursor-pointer"
          >
            프로젝트 채택
          </button>
        )}
      </div>
    </article>
  );
}

export default function RecommendationDrawer({
  recommendations = [],
  units = [],
  edges = [],
  themes = [],
  selectedUnitId = null,
  onPreviewUnitIds,
  onAdoptRecommendation,
  onOpenProjectStudio,
  onClose,
}) {
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('전체');
  const onCloseRef = useRef(onClose);
  const onPreviewUnitIdsRef = useRef(onPreviewUnitIds);
  onCloseRef.current = onClose;
  onPreviewUnitIdsRef.current = onPreviewUnitIds;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      onPreviewUnitIdsRef.current?.([]);
    };
  }, []);

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const selectedUnit = selectedUnitId ? unitMap.get(selectedUnitId) : null;

  const adoptedThemeByRecId = useMemo(() => {
    const map = new Map();
    for (const theme of themes) {
      if (theme?.sourceRecommendationId) {
        map.set(theme.sourceRecommendationId, theme);
      }
    }
    return map;
  }, [themes]);

  const instantSuggestions = useMemo(() => {
    if (!selectedUnitId) return [];
    return computeInstantGraphSuggestions(selectedUnitId, units, edges, themes) || [];
  }, [selectedUnitId, units, edges, themes]);

  const filteredRecommendations = useMemo(() => {
    return recommendations.filter((rec) => {
      if (semesterFilter !== 'ALL' && String(rec.semester) !== semesterFilter) return false;
      if (categoryFilter !== '전체' && rec.category !== categoryFilter) return false;
      return true;
    });
  }, [recommendations, semesterFilter, categoryFilter]);

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex justify-end pointer-events-none" role="dialog" aria-label="추천 프로젝트">
      <aside className="cg-drawer-enter pointer-events-auto relative w-full max-w-[440px] h-dvh bg-white border-l border-[var(--border-hairline)] flex flex-col pb-[env(safe-area-inset-bottom,0px)]" style={{ boxShadow: 'var(--shadow-overlay)' }}>
        <header className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">추천 프로젝트</h2>
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-700 tabular-nums">
              {filteredRecommendations.length}건
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="추천 프로젝트 닫기"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs font-semibold">
            {SEMESTER_FILTERS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSemesterFilter(opt.key)}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  semesterFilter === opt.key
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="scroll-pane flex-1 overflow-y-auto p-5 space-y-5">
          {selectedUnit && instantSuggestions.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
                <Compass className="w-3.5 h-3.5 text-teal-600" />
                <span>현재 단원 즉석 제안</span>
                <span className="text-slate-500 font-medium truncate">
                  ({selectedUnit.subject} · {selectedUnit.title})
                </span>
              </div>
              <div className="space-y-2.5">
                {instantSuggestions.map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    rec={rec}
                    unitMap={unitMap}
                    adoptedTheme={adoptedThemeByRecId.get(rec.id) || null}
                    isInstant
                    onPreviewUnitIds={onPreviewUnitIds}
                    onAdoptRecommendation={onAdoptRecommendation}
                    onOpenProjectStudio={onOpenProjectStudio}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>시나리오 목록</span>
              <span className="tabular-nums text-slate-500">
                채택 {themes.filter((t) => t.sourceRecommendationId).length}건
              </span>
            </div>

            {filteredRecommendations.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                선택한 조건에 맞는 추천 프로젝트가 없습니다.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredRecommendations.map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    rec={rec}
                    unitMap={unitMap}
                    adoptedTheme={adoptedThemeByRecId.get(rec.id) || null}
                    isInstant={false}
                    onPreviewUnitIds={onPreviewUnitIds}
                    onAdoptRecommendation={onAdoptRecommendation}
                    onOpenProjectStudio={onOpenProjectStudio}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
