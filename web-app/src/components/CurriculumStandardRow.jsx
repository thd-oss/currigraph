import React from 'react';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { formatSemesters } from '../utils/textbookCurriculum.js';

export default function CurriculumStandardRow({ std, isOpen, onToggle }) {
  const elementRows = [
    ['지식·이해', std.elements.knowledge],
    ['과정·기능', std.elements.process],
    ['가치·태도', std.elements.value],
  ].filter(([, list]) => list.length > 0);

  return (
    <article>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="w-full px-4 lg:px-5 py-3 text-left flex items-start gap-2 hover:bg-slate-50/70 cursor-pointer"
      >
        <span className="no-print mt-0.5 text-slate-400 shrink-0">
          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </span>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13.5px] leading-snug text-slate-900 min-w-0">
              <span className="font-bold text-slate-500 text-xs tabular-nums mr-2">
                {std.id}
              </span>
              <span className="font-medium">{std.text}</span>
            </p>
            <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
              {std.semesters.length > 0 && formatSemesters(std.semesters)}
              {std.semesters.length > 0 && std.totalCoreHours > 0 && ' · '}
              {std.totalCoreHours > 0 && `${std.totalCoreHours}차시`}
            </span>
          </div>
          {std.linkedAtoms.length > 0 && (
            <p className="text-[11.5px] text-slate-500 leading-relaxed truncate tabular-nums">
              {std.linkedAtoms.map((a) => `${a.title} (${a.textbookScope})`).join(' · ')}
            </p>
          )}
        </div>
      </button>

      {isOpen && (
        <div className="px-6 lg:px-11 py-3.5 bg-[var(--bg-subtle)] border-t border-slate-100 space-y-3 text-xs">
          {std.coreIdea && (
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-600">핵심 아이디어</div>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line">{std.coreIdea}</p>
            </div>
          )}
          {elementRows.length > 0 && (
            <dl className="space-y-1.5 text-[11.5px]">
              {elementRows.map(([label, list]) => (
                <div key={label} className="flex gap-3">
                  <dt className="w-16 shrink-0 font-semibold text-slate-500">{label}</dt>
                  <dd className="text-slate-800 leading-relaxed">{list.join(' · ')}</dd>
                </div>
              ))}
            </dl>
          )}
          {std.linkedAtoms.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-slate-200/80">
              <div className="text-[11px] font-bold text-slate-600">교과서 교수학습내용 상세</div>
              <div className="divide-y divide-slate-200/70">
                {std.linkedAtoms.map((a) => (
                  <div key={a.id} className="py-2 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{a.title}</span>
                      <span className="text-[11px] text-teal-700 font-semibold tabular-nums">
                        {a.textbookScope} · {a.coreHours}차시
                      </span>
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
              <a
                href={std.driveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline"
              >
                교육과정 원문 PDF <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
