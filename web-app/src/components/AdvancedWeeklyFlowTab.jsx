import React, { useMemo } from 'react';
import { CheckSquare, Square, ChevronDown } from 'lucide-react';
import SubjectDot from './ui/SubjectDot.jsx';

export default function AdvancedWeeklyFlowTab({ module: mod, atomMap, onToggleStep }) {
  const weeklyFlow = mod?.weeklyFlow || [];
  const deliverables = mod?.deliverables || [];
  const dailyRoutines = mod?.dailyRoutines || [];
  const assessmentRubric = mod?.assessmentRubric || [];
  const completedSet = useMemo(() => new Set(mod?.completedStepIds || []), [mod?.completedStepIds]);

  const actMap = useMemo(
    () => new Map((mod?.customActivities || []).map((a) => [a.id, a])),
    [mod?.customActivities]
  );

  const resolvedWeeks = useMemo(() => {
    let totalSteps = 0;
    let doneSteps = 0;
    let totalHours = 0;
    let doneHours = 0;

    const weeks = weeklyFlow.map((wk) => {
      let wkHours = 0;
      let wkDone = 0;
      const steps = (wk.steps || []).map((st) => {
        const isDone = completedSet.has(st.id);
        let subject = 'SEL';
        let title = st.refId;
        let scope = '';
        let hours = 0;

        if (st.kind === 'ATOM') {
          const atom = atomMap?.get(st.refId);
          if (atom) {
            subject = atom.subject;
            title = atom.title;
            scope = atom.textbookScope || '';
            hours = Number(atom.coreHours) || 0;
          }
        } else {
          const act = actMap.get(st.refId);
          if (act) {
            subject = 'SEL';
            title = act.title;
            scope = act.kind === 'INTRO' ? '도입' : act.kind === 'PRESENTATION' ? '발표' : '탐구';
            hours = Number(act.hours) || 0;
          }
        }

        totalSteps += 1;
        totalHours += hours;
        wkHours += hours;
        if (isDone) {
          doneSteps += 1;
          doneHours += hours;
          wkDone += 1;
        }
        return { ...st, subject, title, scope, hours, isDone };
      });

      return { ...wk, steps, wkHours, wkDone };
    });

    return { weeks, totalSteps, doneSteps, totalHours, doneHours };
  }, [weeklyFlow, atomMap, actMap, completedSet]);

  const progressPct = resolvedWeeks.totalSteps
    ? Math.round((resolvedWeeks.doneSteps / resolvedWeeks.totalSteps) * 100)
    : 0;

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-semibold text-slate-800">
            진행률 {resolvedWeeks.doneSteps}/{resolvedWeeks.totalSteps}단계
          </span>
          <span className="text-slate-600 font-medium">
            {resolvedWeeks.doneHours}/{resolvedWeeks.totalHours}차시 ({progressPct}%)
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full bg-[var(--accent-solid)] rounded-full transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {deliverables.length > 0 && (
          <div className="pt-1.5 border-t border-slate-200/70 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">핵심 산출물</div>
            <ul className="space-y-0.5 text-[11.5px] text-slate-700">
              {deliverables.map((item, idx) => (
                <li key={item} className="flex items-baseline gap-1.5">
                  <span className="text-slate-400 tabular-nums shrink-0">{idx + 1}.</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {resolvedWeeks.weeks.map((wk) => (
          <section
            key={wk.week}
            className="rounded-xl border border-[var(--border-hairline)] bg-white overflow-hidden"
          >
            <div className="px-3.5 py-2.5 bg-slate-50/80 border-b border-[var(--border-hairline)] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-teal-700 tabular-nums shrink-0">
                    {wk.week}주차
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">· {wk.phase}</span>
                  <h4 className="text-xs font-bold text-slate-900 truncate">{wk.title}</h4>
                </div>
                <span className="text-[11px] font-semibold text-slate-600 tabular-nums shrink-0">
                  {wk.wkDone}/{wk.steps.length} · {wk.wkHours}차시
                </span>
              </div>
              {wk.focus && (
                <p className="text-[11px] text-slate-500 leading-snug">{wk.focus}</p>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {wk.steps.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onToggleStep?.(st.id)}
                  aria-pressed={st.isDone}
                  className={`w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                    st.isDone ? 'bg-slate-50/60' : 'bg-white hover:bg-slate-50/70'
                  }`}
                >
                  <span className="mt-0.5 text-slate-400 shrink-0">
                    {st.isDone ? (
                      <CheckSquare className="w-4 h-4 text-[var(--accent-solid)]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </span>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2">
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="text-[10.5px] text-slate-400 tabular-nums shrink-0">
                          {st.order}
                        </span>
                        <SubjectDot
                          subject={st.subject}
                          className="text-[11px] font-semibold text-slate-600 shrink-0"
                        />
                        <span
                          className={`text-xs font-semibold truncate ${
                            st.isDone ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {st.title}
                        </span>
                      </div>
                      <span className="pl-4 sm:pl-0 text-[10.5px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                        {st.scope ? `${st.scope} · ` : ''}
                        {st.hours}차시
                      </span>
                    </div>
                    {st.selNote && (
                      <p
                        className={`text-[11px] leading-relaxed pl-4 ${
                          st.isDone ? 'text-slate-400' : 'text-slate-600'
                        }`}
                      >
                        {st.selNote}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      {dailyRoutines.length > 0 && (
        <details className="rounded-xl border border-[var(--border-hairline)] bg-white overflow-hidden group">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer select-none flex items-center justify-between hover:bg-slate-50">
            <span>매일 5분 SEL 루틴 ({dailyRoutines.length})</span>
            <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="px-3.5 pb-3 pt-1 border-t border-slate-100 divide-y divide-slate-100 text-xs">
            {dailyRoutines.map((r) => (
              <div key={r.title} className="py-2 flex gap-2.5">
                <dt className="w-16 shrink-0 font-semibold text-teal-700">{r.timing}</dt>
                <dd className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-slate-900">{r.title}</div>
                  <div className="text-[11px] text-slate-600 leading-relaxed">{r.detail}</div>
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      {assessmentRubric.length > 0 && (
        <details className="rounded-xl border border-[var(--border-hairline)] bg-white overflow-hidden group">
          <summary className="px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer select-none flex items-center justify-between hover:bg-slate-50">
            <span>과정 중심 평가 기준 ({assessmentRubric.length})</span>
            <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 divide-y divide-slate-100 text-xs">
            {assessmentRubric.map((item) => (
              <div key={item.area} className="py-2 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{item.area}</span>
                  <span className="text-[10.5px] text-slate-500 tabular-nums">
                    {(item.standardIds || []).join(', ')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{item.criteria}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
