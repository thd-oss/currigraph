import React, { useMemo, useState } from 'react';
import {
  Search, ChevronDown, ChevronRight, ExternalLink, Download, Printer, BookOpen,
} from 'lucide-react';
import { SUBJECT_BADGE_STYLE } from '../utils/graphLogic.js';
import {
  buildTextbookCurriculum,
  buildCurriculumCsv,
  formatSemesters,
} from '../utils/textbookCurriculum.js';
import OverflowMenu from './ui/OverflowMenu.jsx';

const SEMESTER_OPTS = [
  { key: 'ALL', label: '전체' },
  { key: '1', label: '1학기' },
  { key: '2', label: '2학기' },
];

function downloadCsvFile(csvText, fileName) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

function matchesQuery(items, q) {
  return items.some((v) => String(v || '').toLowerCase().includes(q));
}

export default function TextbookCurriculumView({ standards = [], units = [], atoms = [] }) {
  const [viewMode, setViewMode] = useState('STANDARDS');
  const [subjectFilter, setSubjectFilter] = useState('전체');
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState([]);

  const model = useMemo(() => buildTextbookCurriculum({ standards, units, atoms }), [standards, units, atoms]);

  const filteredStandards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return model.textbookStandards.filter((s) => {
      if (subjectFilter !== '전체' && s.subject !== subjectFilter) return false;
      if (semesterFilter !== 'ALL' && !s.semesters.includes(Number(semesterFilter))) return false;
      if (!q) return true;
      return matchesQuery([s.id, s.text, s.domain, s.coreIdea, ...s.linkedAtoms.flatMap((a) => [a.title, a.textbookScope, a.knowledgeScope])], q);
    });
  }, [model.textbookStandards, subjectFilter, semesterFilter, query]);

  const filteredContents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return model.teachingContents.filter((a) => {
      if (subjectFilter !== '전체' && a.subject !== subjectFilter) return false;
      if (semesterFilter !== 'ALL' && a.semester !== Number(semesterFilter)) return false;
      if (!q) return true;
      return matchesQuery([a.title, a.knowledgeScope, a.skillScope, a.textbookScope, a.domain, ...(a.standardIds || [])], q);
    });
  }, [model.teachingContents, subjectFilter, semesterFilter, query]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportCsv = () => {
    const items = viewMode === 'STANDARDS' ? filteredStandards : filteredContents;
    const csv = buildCurriculumCsv(viewMode, items);
    const name = viewMode === 'STANDARDS'
      ? `3학년_교과서_성취기준_${items.length}개.csv`
      : `3학년_교과서_교수학습내용_${items.length}개.csv`;
    downloadCsvFile(csv, name);
  };

  const activeCount = viewMode === 'STANDARDS' ? filteredStandards.length : filteredContents.length;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="no-print px-5 py-3.5 bg-white border-b border-[var(--border-hairline)] shrink-0">
        <div className="max-w-7xl mx-auto w-full space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg text-xs font-semibold tabular-nums">
                <button
                  type="button"
                  onClick={() => setViewMode('STANDARDS')}
                  className={`px-3 py-1.5 rounded-md cursor-pointer whitespace-nowrap ${
                    viewMode === 'STANDARDS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  성취기준별 ({model.totals.standardCount})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('CONTENTS')}
                  className={`px-3 py-1.5 rounded-md cursor-pointer whitespace-nowrap ${
                    viewMode === 'CONTENTS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  교수학습내용별 ({model.totals.contentCount})
                </button>
              </div>

              <div className="inline-flex p-0.5 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg text-xs font-semibold">
                {SEMESTER_OPTS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSemesterFilter(opt.key)}
                    className={`px-2.5 py-1.5 rounded-md cursor-pointer whitespace-nowrap ${
                      semesterFilter === opt.key ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="성취기준·교수내용·쪽수 검색"
                  aria-label="교과서 교육과정 검색"
                  className="w-52 sm:w-64 pl-8 pr-3 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <OverflowMenu
                ariaLabel="내보내기 및 인쇄"
                items={[
                  { id: 'csv', label: `CSV 내보내기 (${activeCount}건)`, icon: Download, onClick: handleExportCsv },
                  { id: 'print', label: '인쇄 / PDF 저장', icon: Printer, onClick: () => window.print() },
                ]}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
            <button
              type="button"
              onClick={() => setSubjectFilter('전체')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border cursor-pointer ${
                subjectFilter === '전체'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-[var(--border-strong)] hover:bg-slate-50'
              }`}
            >
              전체 {viewMode === 'STANDARDS' ? model.totals.standardCount : model.totals.contentCount}
            </button>
            {model.subjectSummary.map((row) => {
              const cnt = viewMode === 'STANDARDS' ? row.standardCount : row.contentCount;
              const active = subjectFilter === row.subject;
              return (
                <button
                  key={row.subject}
                  type="button"
                  onClick={() => setSubjectFilter(row.subject)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-[var(--border-strong)] hover:bg-slate-50'
                  }`}
                >
                  {row.subject} {cnt}
                </button>
              );
            })}
            <span className="ml-auto text-[11px] text-[var(--ink-tertiary)] whitespace-nowrap">
              {activeCount}건 표시
            </span>
          </div>
        </div>
      </div>

      <div className="scroll-pane flex-1 overflow-y-auto p-5">
        <div className="max-w-7xl mx-auto w-full">
          {viewMode === 'STANDARDS' ? (
            filteredStandards.length === 0 ? (
              <div className="p-10 text-center text-xs text-[var(--ink-tertiary)] border border-dashed border-[var(--border-strong)] rounded-xl">
                조건에 맞는 성취기준이 없습니다.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredStandards.map((std) => {
                  const isOpen = expandedIds.includes(std.id);
                  return (
                    <article
                      key={std.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleExpand(std.id)}
                        className="w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-slate-50/70 cursor-pointer"
                      >
                        <span className="no-print mt-0.5 text-slate-400 shrink-0">
                          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </span>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                            <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${SUBJECT_BADGE_STYLE[std.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                              {std.subject}
                            </span>
                            {std.domain && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-slate-600 font-medium">
                                {std.domain}
                              </span>
                            )}
                            {std.semesters.length > 0 && (
                              <span className="text-[10px] font-semibold text-teal-700">
                                {formatSemesters(std.semesters)}
                              </span>
                            )}
                            <span className="font-bold text-slate-900">{std.id}</span>
                            {std.totalCoreHours > 0 && (
                              <span className="ml-auto text-[11px] font-semibold text-slate-500 shrink-0">
                                순수 {std.totalCoreHours}차시
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-medium text-slate-900 leading-snug">{std.text}</p>
                          {std.linkedAtoms.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {std.linkedAtoms.map((a) => (
                                <span
                                  key={a.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-md bg-[var(--bg-subtle)] text-slate-700"
                                >
                                  <BookOpen className="w-3 h-3 text-teal-600 shrink-0" />
                                  <span className="font-semibold text-slate-800">{a.title}</span>
                                  <span className="text-slate-500 tabular-nums">{a.textbookScope}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-4 py-3.5 bg-[var(--bg-subtle)] border-t border-[var(--border-hairline)] space-y-3 text-xs">
                          {std.coreIdea && (
                            <div className="space-y-1">
                              <div className="text-[11px] font-bold text-slate-700">핵심 아이디어</div>
                              <p className="text-slate-700 leading-relaxed whitespace-pre-line">{std.coreIdea}</p>
                            </div>
                          )}
                          {(std.elements.knowledge.length > 0 || std.elements.process.length > 0 || std.elements.value.length > 0) && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              {[
                                ['지식·이해', std.elements.knowledge],
                                ['과정·기능', std.elements.process],
                                ['가치·태도', std.elements.value],
                              ].filter(([, list]) => list.length > 0).map(([label, list]) => (
                                <div key={label} className="p-2.5 rounded-lg bg-white space-y-1">
                                  <div className="text-[10px] font-bold text-slate-500">{label}</div>
                                  <ul className="space-y-0.5 text-[11px] text-slate-700 list-disc list-inside">
                                    {list.map((k, i) => <li key={i}>{k}</li>)}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          )}
                          {std.linkedAtoms.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-bold text-slate-700">교과서 교수학습내용 상세</div>
                              <div className="space-y-1.5">
                                {std.linkedAtoms.map((a) => (
                                  <div key={a.id} className="p-2.5 rounded-lg bg-white space-y-0.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-bold text-slate-900">{a.title}</span>
                                      <span className="text-[11px] text-teal-700 font-semibold tabular-nums">{a.textbookScope} · {a.coreHours}차시</span>
                                    </div>
                                    <div className="text-[11px] text-slate-600">지식: {a.knowledgeScope}</div>
                                    <div className="text-[11px] text-slate-600">기능: {a.skillScope}</div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {std.driveUrl && (
                            <div className="flex justify-end no-print">
                              <a href={std.driveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline">
                                교육과정 원문 PDF <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )
          ) : (
            <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-xl bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-[var(--border-hairline)]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">교과·학기</th>
                    <th className="py-2.5 px-3 font-semibold">교수 내용 · 지식 및 기능 범위</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">교과서 범위</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">시수</th>
                    <th className="py-2.5 px-3 font-semibold">성취기준</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredContents.length === 0 ? (
                    <tr><td colSpan={5} className="p-10 text-center text-slate-500">조건에 맞는 교수학습내용이 없습니다.</td></tr>
                  ) : filteredContents.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${SUBJECT_BADGE_STYLE[a.subject] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                          {a.subject} {a.semester}학기
                        </span>
                        <div className="mt-1 text-[10px] text-slate-500">{a.domain}</div>
                      </td>
                      <td className="py-2.5 px-3 space-y-0.5 min-w-[260px]">
                        <div className="font-bold text-slate-900">{a.title}</div>
                        <div className="text-[11px] text-slate-600">지식: {a.knowledgeScope}</div>
                        <div className="text-[11px] text-slate-500">기능: {a.skillScope}</div>
                      </td>
                      <td className="py-2.5 px-3 text-teal-800 font-medium tabular-nums whitespace-nowrap">{a.textbookScope}</td>
                      <td className="py-2.5 px-3 text-slate-700 font-semibold tabular-nums whitespace-nowrap">{a.coreHours}차시</td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(a.standardTexts || []).map((st) => (
                            <span key={st.id} title={st.text || st.id} className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-[var(--bg-subtle)] text-slate-700 tabular-nums whitespace-nowrap">
                              {st.id}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
