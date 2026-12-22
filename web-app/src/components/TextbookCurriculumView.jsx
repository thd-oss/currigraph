import React, { useMemo, useState } from 'react';
import { Search, Download, Printer } from 'lucide-react';
import { SUBJECT_DOT_COLOR } from '../utils/graphLogic.js';
import { buildTextbookCurriculum, buildCurriculumCsv } from '../utils/textbookCurriculum.js';
import OverflowMenu from './ui/OverflowMenu.jsx';
import SubjectDot from './ui/SubjectDot.jsx';
import CurriculumStandardRow from './CurriculumStandardRow.jsx';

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

const matchesQuery = (items, q) => items.some((v) => String(v || '').toLowerCase().includes(q));

function groupBySubjectAndDomain(items) {
  const map = new Map();
  for (const item of items) {
    const domain = item.domain || '기타 영역';
    const key = `${item.subject}__${domain}`;
    if (!map.has(key)) map.set(key, { key, subject: item.subject, domain, items: [] });
    map.get(key).items.push(item);
  }
  return Array.from(map.values());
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

  const standardGroups = useMemo(() => groupBySubjectAndDomain(filteredStandards), [filteredStandards]);
  const contentGroups = useMemo(() => groupBySubjectAndDomain(filteredContents), [filteredContents]);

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

  const totalCount = viewMode === 'STANDARDS' ? model.totals.standardCount : model.totals.contentCount;
  const activeCount = viewMode === 'STANDARDS' ? filteredStandards.length : filteredContents.length;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="no-print px-4 lg:px-5 py-2.5 bg-slate-50/70 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs font-semibold tabular-nums">
            <button
              type="button"
              onClick={() => setViewMode('STANDARDS')}
              className={`px-2.5 py-1 rounded-md cursor-pointer whitespace-nowrap ${
                viewMode === 'STANDARDS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              성취기준별 ({model.totals.standardCount})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('CONTENTS')}
              className={`px-2.5 py-1 rounded-md cursor-pointer whitespace-nowrap ${
                viewMode === 'CONTENTS' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              교수학습내용별 ({model.totals.contentCount})
            </button>
          </div>

          <div className="inline-flex p-0.5 bg-slate-200/70 rounded-lg text-xs font-semibold">
            {SEMESTER_OPTS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSemesterFilter(opt.key)}
                className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap ${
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
              placeholder="기준·내용·쪽수 검색"
              aria-label="교과서 교육과정 검색"
              className="w-44 sm:w-56 pl-8 pr-3 py-1 text-xs bg-white border border-[var(--border-hairline)] rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <span className="hidden sm:inline text-[11px] text-[var(--ink-tertiary)] tabular-nums whitespace-nowrap">
            {activeCount}건
          </span>
          <OverflowMenu
            ariaLabel="내보내기 및 인쇄"
            items={[
              { id: 'csv', label: `CSV 내보내기 (${activeCount}건)`, icon: Download, onClick: handleExportCsv },
              { id: 'print', label: '인쇄 / PDF 저장', icon: Printer, onClick: () => window.print() },
            ]}
          />
        </div>
      </div>

      <div className="no-print lg:hidden px-4 py-2 bg-white border-b border-[var(--border-hairline)] flex items-center gap-1.5 overflow-x-auto shrink-0 tabular-nums">
        <button
          type="button"
          onClick={() => setSubjectFilter('전체')}
          className={`px-2.5 py-1 text-[11px] font-medium rounded-full cursor-pointer whitespace-nowrap ${
            subjectFilter === '전체' ? 'bg-slate-900 text-white' : 'bg-[var(--bg-subtle)] text-slate-600'
          }`}
        >
          전체 {totalCount}
        </button>
        {model.subjectSummary.map((row) => {
          const cnt = viewMode === 'STANDARDS' ? row.standardCount : row.contentCount;
          const active = subjectFilter === row.subject;
          return (
            <button
              key={row.subject}
              type="button"
              onClick={() => setSubjectFilter(row.subject)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-full cursor-pointer whitespace-nowrap ${
                active ? 'bg-slate-900 text-white' : 'bg-[var(--bg-subtle)] text-slate-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  active ? 'bg-white' : SUBJECT_DOT_COLOR[row.subject] || 'bg-slate-400'
                }`}
                aria-hidden="true"
              />
              {row.subject} {cnt}
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 flex">
        <nav
          aria-label="교과 인덱스"
          className="no-print hidden lg:flex lg:flex-col w-44 shrink-0 border-r border-[var(--border-hairline)] bg-slate-50/40 p-2.5 gap-0.5 overflow-y-auto tabular-nums"
        >
          <button
            type="button"
            onClick={() => setSubjectFilter('전체')}
            className={`px-2.5 py-2 rounded-lg text-xs flex items-center justify-between cursor-pointer transition-colors ${
              subjectFilter === '전체'
                ? 'bg-white text-slate-900 font-bold shadow-2xs border border-[var(--border-hairline)]'
                : 'text-slate-600 hover:bg-white/70 font-medium border border-transparent'
            }`}
          >
            <span>전체 교과</span>
            <span className="text-[11px] text-slate-400 font-medium">{totalCount}</span>
          </button>
          <div className="my-1.5 border-t border-[var(--border-hairline)]" />
          {model.subjectSummary.map((row) => {
            const cnt = viewMode === 'STANDARDS' ? row.standardCount : row.contentCount;
            const active = subjectFilter === row.subject;
            return (
              <button
                key={row.subject}
                type="button"
                onClick={() => setSubjectFilter(row.subject)}
                className={`px-2.5 py-2 rounded-lg text-xs flex items-center justify-between cursor-pointer transition-colors ${
                  active
                    ? 'bg-white text-slate-900 font-bold shadow-2xs border border-[var(--border-hairline)]'
                    : 'text-slate-600 hover:bg-white/70 font-medium border border-transparent'
                }`}
              >
                <SubjectDot subject={row.subject} dotSize="w-1.5 h-1.5" />
                <span className="text-[11px] text-slate-400 font-medium">{cnt}</span>
              </button>
            );
          })}
        </nav>

        <div className="scroll-pane flex-1 min-w-0 overflow-y-auto bg-white">
          {viewMode === 'STANDARDS' ? (
            standardGroups.length === 0 ? (
              <div className="m-5 p-10 text-center text-xs text-[var(--ink-tertiary)] border border-dashed border-[var(--border-strong)] rounded-xl">
                조건에 맞는 성취기준이 없습니다.
              </div>
            ) : (
              <div>
                {standardGroups.map((group) => (
                  <section key={group.key}>
                    <div className="sticky top-0 z-10 px-4 lg:px-5 py-2 bg-slate-50/95 border-y border-[var(--border-hairline)] flex items-center justify-between text-xs backdrop-blur-xs">
                      <SubjectDot
                        subject={group.subject}
                        suffix={`· ${group.domain}`}
                        dotSize="w-2 h-2"
                        className="font-bold text-slate-900"
                      />
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        {group.items.length}개
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {group.items.map((std) => (
                        <CurriculumStandardRow
                          key={std.id}
                          std={std}
                          isOpen={expandedIds.includes(std.id)}
                          onToggle={() => toggleExpand(std.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )
          ) : contentGroups.length === 0 ? (
            <div className="m-5 p-10 text-center text-xs text-[var(--ink-tertiary)] border border-dashed border-[var(--border-strong)] rounded-xl">
              조건에 맞는 교수학습내용이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-white text-slate-500 border-b border-[var(--border-hairline)]">
                  <tr>
                    <th className="py-2 px-4 font-semibold">교수 내용 · 지식 및 기능 범위</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">학기</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">교과서 범위</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap text-right">시수</th>
                    <th className="py-2 px-4 font-semibold">성취기준</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contentGroups.map((group) => (
                    <React.Fragment key={group.key}>
                      <tr className="bg-slate-50/95 border-y border-[var(--border-hairline)]">
                        <td colSpan={5} className="py-2 px-4">
                          <div className="flex items-center justify-between">
                            <SubjectDot
                              subject={group.subject}
                              suffix={`· ${group.domain}`}
                              dotSize="w-2 h-2"
                              className="text-xs font-bold text-slate-900"
                            />
                            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                              {group.items.length}개
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.items.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/70 align-top">
                          <td className="py-2.5 px-4 space-y-0.5 min-w-[260px]">
                            <div className="font-semibold text-slate-900">{a.title}</div>
                            <div className="text-[11px] text-slate-600">{a.knowledgeScope}</div>
                            {a.skillScope && (
                              <div className="text-[11px] text-slate-400">기능: {a.skillScope}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">{a.semester}학기</td>
                          <td className="py-2.5 px-3 text-teal-800 font-medium tabular-nums whitespace-nowrap">{a.textbookScope}</td>
                          <td className="py-2.5 px-3 text-slate-700 font-semibold tabular-nums whitespace-nowrap text-right">{a.coreHours}차시</td>
                          <td className="py-2.5 px-4 text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                            {(a.standardTexts || []).map((st) => st.id).join(', ')}
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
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
