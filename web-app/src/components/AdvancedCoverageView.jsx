import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ArrowUpRight, ExternalLink } from 'lucide-react';
import { SUBJECT_BADGE_STYLE, SUBJECTS } from '../utils/graphLogic.js';

const STD_BADGE = {
  달성: { label: '달성', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  부분누락: { label: '부분 누락', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  누락: { label: '누락 경고', className: 'bg-red-50 text-red-700 border-red-200' },
  참고: { label: '참고', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export default function AdvancedCoverageView({
  audit,
  onGoToAssembler,
  onOpenModuleDrawer,
}) {
  const [activeTab, setActiveTab] = useState('ATOMS');
  const [subjectFilter, setSubjectFilter] = useState('전체');
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const summary = audit.summary;
  const atomRows = audit.atomRows || [];
  const g3Rows = audit.g3StandardRows || [];
  const refRows = audit.referenceStandardRows || [];
  const conflicts = audit.conflicts || [];

  const availableSubjects = useMemo(() => {
    const src = activeTab === 'ATOMS' ? atomRows : activeTab === 'G3' ? g3Rows : refRows;
    const set = new Set(src.map((r) => r.subject));
    return ['전체', ...SUBJECTS.filter((s) => set.has(s))];
  }, [activeTab, atomRows, g3Rows, refRows]);

  const switchTab = (next) => { setActiveTab(next); setSubjectFilter('전체'); setOnlyUnassigned(false); };

  const filteredAtoms = useMemo(
    () => atomRows.filter((r) => {
      if (subjectFilter !== '전체' && r.subject !== subjectFilter) return false;
      if (onlyUnassigned && r.status !== '미배당') return false;
      return true;
    }),
    [atomRows, subjectFilter, onlyUnassigned]
  );

  const filteredStds = useMemo(() => {
    const src = activeTab === 'G3' ? g3Rows : refRows;
    return src.filter((r) => {
      if (subjectFilter !== '전체' && r.subject !== subjectFilter) return false;
      if (activeTab === 'G3' && onlyUnassigned && r.status === '달성') return false;
      return true;
    });
  }, [activeTab, g3Rows, refRows, subjectFilter, onlyUnassigned]);

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 bg-slate-50 border-b border-[var(--border-hairline)] shrink-0">
        <div className="max-w-7xl mx-auto w-full space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500">교수 내용·범위 원자</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900">{summary.assignedAtoms}/{summary.totalAtoms}</span>
              {summary.unassignedAtoms > 0 && (
                <span className="text-[11px] font-semibold text-red-700">미배당 {summary.unassignedAtoms}</span>
              )}
            </div>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500">3학년 성취기준</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900">{summary.g3CoveredStandards}/{summary.g3TotalStandards}</span>
              {summary.g3OmittedStandards > 0 && (
                <span className="text-[11px] font-semibold text-red-700">누락 {summary.g3OmittedStandards}</span>
              )}
            </div>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500">총 편성 시수</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900">{summary.totalPlannedHours}차시</span>
              <span className="text-[11px] text-slate-500">순수 {summary.totalCoreHours}</span>
            </div>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500">위계 역전</div>
            <div className="mt-1 flex items-center gap-1.5">
              {summary.conflictCount > 0 ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <span className="text-lg font-bold text-red-700">{summary.conflictCount}건</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-lg font-bold text-emerald-700">0건</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs font-semibold">
            <button type="button" onClick={() => switchTab('ATOMS')} className={`px-3 py-1.5 rounded-md cursor-pointer ${activeTab === 'ATOMS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
              교수 내용·범위 원자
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
              onClick={() => setOnlyUnassigned((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${onlyUnassigned ? 'bg-red-600 text-white border-red-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}
            >
              {activeTab === 'ATOMS' ? '미배당만 보기' : '누락만 보기'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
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
        <div className="max-w-7xl mx-auto w-full space-y-4">
        {conflicts.length > 0 && activeTab === 'ATOMS' && (
          <section className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 space-y-2">
            <h3 className="text-xs font-bold text-red-900 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> 선수 위계 경고 ({conflicts.length}건)
            </h3>
            <div className="space-y-1">
              {conflicts.slice(0, 8).map((c) => (
                <div key={c.id} className="px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-800">
                    <strong>{c.prereqTitle}</strong> → <strong>{c.targetTitle}</strong>
                    <span className="ml-2 text-red-700">{c.reason}</span>
                  </span>
                  <button type="button" onClick={() => onOpenModuleDrawer?.(c.targetModuleId)} className="text-[11px] font-semibold text-red-800 hover:underline cursor-pointer">
                    주제 열기
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'ATOMS' ? (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">교과</th>
                  <th className="py-2.5 px-3 font-semibold">교수 내용</th>
                  <th className="py-2.5 px-3 font-semibold">교과서 범위</th>
                  <th className="py-2.5 px-3 font-semibold">시수</th>
                  <th className="py-2.5 px-3 font-semibold">배당 상태</th>
                  <th className="py-2.5 px-3 font-semibold text-right">이동</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAtoms.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-slate-500">조건에 해당하는 내용이 없습니다.</td></tr>
                ) : filteredAtoms.map((row) => (
                  <tr key={row.id} className={row.status === '미배당' ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[row.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>{row.subject}</span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{row.title}</td>
                    <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">{row.textbookScope}</td>
                    <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">{row.coreHours}차시</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.status === '배당' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {row.assignedModuleTitle} ({row.assignedWeekStart}~{row.assignedWeekEnd}주)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-red-50 text-red-700 border border-red-200">미배당</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {row.assignedModuleId ? (
                        <button type="button" onClick={() => onOpenModuleDrawer?.(row.assignedModuleId)} className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 cursor-pointer">
                          주제 편집
                        </button>
                      ) : (
                        <button type="button" onClick={onGoToAssembler} className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer">
                          조립 보드 <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">코드</th>
                  <th className="py-2.5 px-3 font-semibold">교과</th>
                  <th className="py-2.5 px-3 font-semibold">성취기준</th>
                  <th className="py-2.5 px-3 font-semibold">상태</th>
                  <th className="py-2.5 px-3 font-semibold text-right">원문</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStds.map((std) => {
                  const badge = STD_BADGE[std.status] || STD_BADGE.참고;
                  return (
                    <tr key={std.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap tabular-nums">{std.id}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[std.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>{std.subject}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 leading-relaxed">{std.text}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${badge.className}`}>{badge.label}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {std.driveUrl && (
                          <a href={std.driveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-blue-700 hover:underline font-medium">
                            원문 <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
