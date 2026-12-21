import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, AlertTriangle, CheckCircle2, ExternalLink, FolderKanban, ArrowUpRight } from 'lucide-react';
import { SUBJECT_BADGE_STYLE, SUBJECTS } from '../utils/graphLogic.js';
import { computeCoverageAudit } from '../utils/coverageEngine.js';

const LESSON_STATUS_BADGE = {
  단독: { label: '단독 달성', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  통합: { label: '통합 달성', className: 'bg-teal-50 text-teal-800 border-teal-200' },
  누락: { label: '누락 경고', className: 'bg-red-50 text-red-700 border-red-200' },
};

const STD_STATUS_BADGE = {
  달성: { label: '달성', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  통합달성: { label: '통합 달성', className: 'bg-teal-50 text-teal-800 border-teal-200' },
  부분누락: { label: '부분 누락', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  누락: { label: '누락 경고', className: 'bg-red-50 text-red-700 border-red-200' },
  참고: { label: '참고', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

function formatUnitTitle(unitNumber, title) {
  const text = String(title || '').trim();
  if (!unitNumber || /^\d+\s*\./.test(text)) return text;
  return `${unitNumber}. ${text}`;
}

export default function CoverageAuditView({
  units = [], themes = [], standards = [], edges = [],
  onJumpToUnit, onOpenProjectStudio,
}) {
  const [activeTab, setActiveTab] = useState('UNITS');
  const [subjectFilter, setSubjectFilter] = useState('전체');
  const [onlyOmitted, setOnlyOmitted] = useState(false);
  const [expandedUnitIds, setExpandedUnitIds] = useState([]);

  const audit = useMemo(
    () => computeCoverageAudit({ units, themes, standards, edges }),
    [units, themes, standards, edges]
  );

  const summary = audit.summary;
  const unitRows = audit.unitRows || [];
  const g3Rows = audit.g3StandardRows || [];
  const refRows = audit.referenceStandardRows || [];

  const availableSubjects = useMemo(() => {
    const source = activeTab === 'UNITS' ? unitRows : activeTab === 'G3' ? g3Rows : refRows;
    const set = new Set(source.map((r) => r.subject).filter(Boolean));
    return ['전체', ...SUBJECTS.filter((s) => set.has(s)), ...[...set].filter((s) => !SUBJECTS.includes(s))];
  }, [activeTab, unitRows, g3Rows, refRows]);

  const filteredUnitRows = useMemo(
    () => unitRows.filter((row) => {
      if (subjectFilter !== '전체' && row.subject !== subjectFilter) return false;
      if (onlyOmitted && row.omittedLessons === 0 && row.status !== '누락' && row.status !== '부분누락') return false;
      return true;
    }),
    [unitRows, subjectFilter, onlyOmitted]
  );

  const filteredStdRows = useMemo(() => {
    const base = activeTab === 'G3' ? g3Rows : refRows;
    return base.filter((row) => {
      if (subjectFilter !== '전체' && row.subject !== subjectFilter) return false;
      if (activeTab === 'G3' && onlyOmitted && row.status !== '누락' && row.status !== '부분누락') return false;
      return true;
    });
  }, [activeTab, g3Rows, refRows, subjectFilter, onlyOmitted]);

  const toggleUnitExpand = (unitId) => {
    setExpandedUnitIds((prev) => (prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]));
  };

  const switchTab = (next) => {
    setActiveTab(next);
    setSubjectFilter('전체');
  };

  const cards = [
    { label: '단원', value: `${summary.coveredUnits}/${summary.totalUnits}`, sub: summary.omittedUnits > 0 ? `누락 ${summary.omittedUnits}` : null, subClass: 'text-red-600' },
    { label: '교과서 차시', value: `${summary.coveredLessons}/${summary.totalLessons}`, sub: `통합 달성 ${summary.integratedLessons}`, subClass: 'text-teal-700' },
    { label: '3학년 성취기준', value: `${summary.g3CoveredStandards}/${summary.g3TotalStandards}`, sub: summary.g3OmittedStandards > 0 ? `누락 ${summary.g3OmittedStandards}` : null, subClass: 'text-red-600' },
  ];

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 bg-slate-50 border-b border-[var(--border-hairline)] shrink-0">
        <div className="max-w-7xl mx-auto w-full space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.map((c) => (
            <div key={c.label} className="p-3 rounded-xl bg-white border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500">{c.label}</div>
              <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-xl font-bold text-slate-900">{c.value}</span>
                {c.sub && <span className={`text-[11px] font-semibold ${c.subClass}`}>{c.sub}</span>}
              </div>
            </div>
          ))}
          <div className="p-3 rounded-xl bg-white border border-slate-200">
            <div className="text-[11px] font-semibold text-slate-500">위계 역전</div>
            <div className="mt-1 flex items-center gap-1.5 tabular-nums">
              {summary.activeConflicts > 0 ? (
                <><AlertTriangle className="w-4 h-4 text-red-600" /><span className="text-xl font-bold text-red-700">{summary.activeConflicts}건</span></>
              ) : (
                <><CheckCircle2 className="w-4 h-4 text-emerald-600" /><span className="text-xl font-bold text-emerald-700">0건</span></>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs font-semibold">
            <button type="button" onClick={() => switchTab('UNITS')} className={`px-3 py-1.5 rounded-md cursor-pointer ${activeTab === 'UNITS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              교과서 단원·차시
            </button>
            <button type="button" onClick={() => switchTab('G3')} className={`px-3 py-1.5 rounded-md cursor-pointer ${activeTab === 'G3' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              교과서 성취기준
            </button>
            <button type="button" onClick={() => switchTab('REF')} className={`px-3 py-1.5 rounded-md tabular-nums cursor-pointer ${activeTab === 'REF' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              4학년·미보유 참고 ({summary.refTotalStandards}개)
            </button>
          </div>
          {activeTab !== 'REF' && (
            <button
              type="button"
              onClick={() => setOnlyOmitted((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${onlyOmitted ? 'bg-red-600 text-white border-red-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}
            >
              누락만 보기
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {availableSubjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSubjectFilter(subj)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border cursor-pointer transition-colors ${subjectFilter === subj ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}
            >
              {subj}
            </button>
          ))}
        </div>
        </div>
      </div>

      <div className="scroll-pane flex-1 overflow-y-auto p-5">
        <div className="max-w-7xl mx-auto w-full">
        {activeTab === 'UNITS' ? (
          <div className="space-y-2">
            {filteredUnitRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                조건에 해당하는 단원이 없습니다.
              </div>
            ) : filteredUnitRows.map((row) => {
              const isExpanded = expandedUnitIds.includes(row.unitId);
              const lessons = row.lessonStatuses || [];
              return (
                <div key={row.unitId} className="border border-slate-200 rounded-xl overflow-hidden">
                  <div
                    onClick={() => toggleUnitExpand(row.unitId)}
                    className={`px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs cursor-pointer transition-colors ${row.omittedLessons > 0 ? 'bg-red-50/40 hover:bg-red-50/70' : 'bg-white hover:bg-slate-50'}`}
                  >
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[row.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                      {row.subject} {row.semester}학기
                    </span>
                    <span className="font-bold text-slate-900 flex-1 min-w-[140px]">
                      {formatUnitTitle(row.unitNumber, row.title)}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {row.coveredLessons}/{row.totalLessons}차시
                    </span>
                    {row.integratedLessons > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-teal-50 text-teal-800 border border-teal-200 tabular-nums">
                        통합 {row.integratedLessons}
                      </span>
                    )}
                    {row.omittedLessons > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-red-100 text-red-700 border border-red-200 tabular-nums">
                        누락 경고 {row.omittedLessons}
                      </span>
                    )}
                    <div className="flex items-center gap-1 ml-1" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => onJumpToUnit?.(row.unitId)} className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer">
                        보드에서 보기 <ArrowUpRight className="w-3 h-3" />
                      </button>
                      {row.themeId && (
                        <button type="button" onClick={() => onOpenProjectStudio?.(row.themeId)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 cursor-pointer">
                          <FolderKanban className="w-3 h-3" /> 스튜디오 열기
                        </button>
                      )}
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="divide-y divide-slate-100 border-t border-slate-200 bg-slate-50/40">
                      {lessons.map((les) => {
                        const badge = LESSON_STATUS_BADGE[les.status] || LESSON_STATUS_BADGE.단독;
                        return (
                          <div key={les.lessonId} className="px-4 py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="text-[11px] text-slate-500 tabular-nums shrink-0 w-10">{les.lessonNo}차시</span>
                              <span className="text-slate-800 truncate">{les.title}</span>
                            </div>
                            <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border shrink-0 ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">코드</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">교과</th>
                    <th className="py-2 px-3 font-semibold">성취기준</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">상태</th>
                    <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">원문</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStdRows.map((row) => {
                    const badge = STD_STATUS_BADGE[row.status] || STD_STATUS_BADGE.달성;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap tabular-nums">{row.id}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[row.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                            {row.subject}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700 leading-relaxed">{row.text}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${badge.className}`}>{badge.label}</span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {row.driveUrl ? (
                            <a href={row.driveUrl} target="_blank" rel="noreferrer" aria-label={`${row.id} 원문 열기`} className="inline-flex items-center text-teal-700 hover:underline">
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : <span className="text-slate-300">-</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
