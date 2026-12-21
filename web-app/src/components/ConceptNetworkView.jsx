import React, { useMemo, useState } from 'react';
import { Layers, AlertCircle, CheckCircle2, PlusSquare } from 'lucide-react';
import { SUBJECT_BADGE_STYLE, isEdgeInConflict } from '../utils/graphLogic.js';

const COL_W = 248;
const CANVAS_W = 920;
const NODE_H = 56;
const NODE_GAP = 12;

export default function ConceptNetworkView({
  units,
  concepts,
  edges,
  onSelectUnit,
  onBatchCheckUnits,
}) {
  const [activeConceptId, setActiveConceptId] = useState(null);

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const subjectPairSummary = useMemo(() => {
    const pairs = new Map();
    for (const e of edges) {
      const s = unitMap.get(e.sourceUnitId);
      const t = unitMap.get(e.targetUnitId);
      if (!s || !t || s.subject === t.subject) continue;
      const key =
        e.type === 'REQUIRES'
          ? `${s.subject} → ${t.subject}`
          : [s.subject, t.subject].sort().join(' ↔ ');
      const prev = pairs.get(key) || { key, type: e.type, total: 0, conflicts: 0 };
      prev.total += 1;
      if (isEdgeInConflict(e, unitMap)) prev.conflicts += 1;
      pairs.set(key, prev);
    }
    return Array.from(pairs.values());
  }, [edges, unitMap]);

  const graph = useMemo(() => {
    const leftUnits = units.filter((u) =>
      (u.teachesConcepts || []).some((tc) => {
        const c = concepts.find((item) => item.id === tc.conceptId);
        return c?.type === 'SKILL';
      })
    );
    const rightUnits = units.filter(
      (u) =>
        (u.requiresConcepts || []).length > 0 ||
        (u.teachesConcepts || []).some((tc) => {
          const c = concepts.find((item) => item.id === tc.conceptId);
          return c?.type === 'TOPIC';
        })
    );

    const maxCount = Math.max(leftUnits.length, concepts.length, rightUnits.length, 1);
    const height = Math.max(480, maxCount * (NODE_H + NODE_GAP) + 48);

    const placeColumn = (items, x) => {
      const totalStack = items.length * NODE_H + Math.max(0, items.length - 1) * NODE_GAP;
      const startY = Math.max(24, (height - totalStack) / 2);
      return items.map((item, idx) => ({
        item,
        x,
        y: startY + idx * (NODE_H + NODE_GAP),
        centerY: startY + idx * (NODE_H + NODE_GAP) + NODE_H / 2,
      }));
    };

    const leftNodes = placeColumn(leftUnits, 24);
    const centerNodes = placeColumn(concepts, (CANVAS_W - COL_W) / 2);
    const rightNodes = placeColumn(rightUnits, CANVAS_W - COL_W - 24);

    const leftMap = new Map(leftNodes.map((n) => [n.item.id, n]));
    const centerMap = new Map(centerNodes.map((n) => [n.item.id, n]));
    const rightMap = new Map(rightNodes.map((n) => [n.item.id, n]));

    const conflictConceptIds = new Set();
    for (const e of edges) {
      if (isEdgeInConflict(e, unitMap)) {
        for (const cid of e.conceptIds || []) conflictConceptIds.add(cid);
      }
    }

    const links = [];
    for (const u of units) {
      for (const tc of u.teachesConcepts || []) {
        const cNode = centerMap.get(tc.conceptId);
        if (!cNode) continue;
        if (cNode.item.type === 'SKILL' && leftMap.has(u.id)) {
          const uNode = leftMap.get(u.id);
          links.push({
            id: `teach-${u.id}-${tc.conceptId}`,
            conceptId: tc.conceptId,
            unitId: u.id,
            kind: 'TEACH_SKILL',
            conflict: conflictConceptIds.has(tc.conceptId),
            x1: uNode.x + COL_W,
            y1: uNode.centerY,
            x2: cNode.x,
            y2: cNode.centerY,
          });
        } else if (cNode.item.type === 'TOPIC' && rightMap.has(u.id)) {
          const uNode = rightMap.get(u.id);
          links.push({
            id: `topic-${u.id}-${tc.conceptId}`,
            conceptId: tc.conceptId,
            unitId: u.id,
            kind: 'TOPIC_LINK',
            conflict: false,
            x1: cNode.x + COL_W,
            y1: cNode.centerY,
            x2: uNode.x,
            y2: uNode.centerY,
          });
        }
      }

      for (const rc of u.requiresConcepts || []) {
        const cNode = centerMap.get(rc.conceptId);
        const uNode = rightMap.get(u.id);
        if (!cNode || !uNode) continue;
        const hasConflictOnThisTarget = edges.some(
          (e) =>
            e.targetUnitId === u.id &&
            (e.conceptIds || []).includes(rc.conceptId) &&
            isEdgeInConflict(e, unitMap)
        );
        links.push({
          id: `req-${rc.conceptId}-${u.id}`,
          conceptId: rc.conceptId,
          unitId: u.id,
          kind: 'REQUIRE_SKILL',
          conflict: hasConflictOnThisTarget,
          x1: cNode.x + COL_W,
          y1: cNode.centerY,
          x2: uNode.x,
          y2: uNode.centerY,
        });
      }
    }

    return { height, leftNodes, centerNodes, rightNodes, links, conflictConceptIds };
  }, [units, concepts, edges, unitMap]);

  const activeConnectedUnitIds = useMemo(() => {
    if (!activeConceptId) return new Set();
    return new Set(
      graph.links.filter((l) => l.conceptId === activeConceptId).map((l) => l.unitId)
    );
  }, [activeConceptId, graph.links]);

  const activeConcept = concepts.find((c) => c.id === activeConceptId) || null;

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 mr-1">교과 간 교차 현황</span>
          {subjectPairSummary.map((pair) => (
            <span
              key={pair.key}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border tabular-nums ${
                pair.conflicts > 0
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : pair.type === 'THEMATIC'
                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {pair.key}
              <span className="opacity-75">({pair.total}건)</span>
              {pair.conflicts > 0 && (
                <span className="font-semibold text-red-600">· 역전 {pair.conflicts}</span>
              )}
            </span>
          ))}
        </div>

        {activeConcept && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onBatchCheckUnits(Array.from(activeConnectedUnitIds))}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-teal-600 rounded-md hover:bg-teal-700 cursor-pointer"
            >
              <PlusSquare className="w-3.5 h-3.5" />
              연결된 {activeConnectedUnitIds.size}개 단원 통합 빌더에 담기
            </button>
            <button
              type="button"
              onClick={() => setActiveConceptId(null)}
              className="px-2.5 py-1 text-xs text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              필터 해제
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-50/40">
        <div style={{ width: CANVAS_W, height: graph.height + 36 }} className="relative shrink-0">
          <div className="grid grid-cols-3 text-xs font-semibold text-slate-500 pb-2 px-6">
            <div>원리·기능 직접 지도 단원</div>
            <div className="text-center">공통 개념·주제 허브 (클릭하여 포커스)</div>
            <div className="text-right">타 교과 활용 및 주제 통합 단원</div>
          </div>

          <div style={{ width: CANVAS_W, height: graph.height }} className="relative">
            <svg width={CANVAS_W} height={graph.height} className="absolute inset-0 pointer-events-none">
              {graph.links.map((link) => {
                const dimmed = activeConceptId && link.conceptId !== activeConceptId;
                const midX = (link.x1 + link.x2) / 2;
                const path = `M ${link.x1} ${link.y1} C ${midX} ${link.y1}, ${midX} ${link.y2}, ${link.x2} ${link.y2}`;

                let stroke = '#3B82F6';
                let dash = undefined;
                if (link.kind === 'TOPIC_LINK') {
                  stroke = '#0D9488';
                  dash = '4 4';
                } else if (link.conflict) {
                  stroke = '#DC2626';
                  dash = '6 4';
                }

                return (
                  <path
                    key={link.id}
                    d={path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={dimmed ? 1 : link.conflict ? 2.4 : 1.8}
                    strokeDasharray={dash}
                    strokeOpacity={dimmed ? 0.12 : 0.8}
                  />
                );
              })}
            </svg>

            {graph.leftNodes.map(({ item: u, x, y }) => {
              const dimmed = activeConceptId && !activeConnectedUnitIds.has(u.id);
              return (
                <button
                  key={`left-${u.id}`}
                  type="button"
                  onClick={() => onSelectUnit(u.id)}
                  style={{ left: x, top: y, width: COL_W, height: NODE_H }}
                  className={`absolute px-3 py-2 rounded-lg border bg-white text-left transition-opacity cursor-pointer hover:border-blue-500 ${
                    dimmed ? 'opacity-25 border-slate-200' : 'border-slate-300 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`px-1.5 py-0.2 text-[10px] font-semibold rounded border ${
                        SUBJECT_BADGE_STYLE[u.subject]
                      }`}
                    >
                      {u.subject} {u.semester}-{u.unitNumber}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {u.plannedWeekStart}~{u.plannedWeekEnd}주
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 truncate mt-1">
                    {u.title}
                  </div>
                </button>
              );
            })}

            {graph.centerNodes.map(({ item: c, x, y }) => {
              const isSelected = activeConceptId === c.id;
              const dimmed = activeConceptId && !isSelected;
              const hasConflict = graph.conflictConceptIds.has(c.id);

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveConceptId(isSelected ? null : c.id)}
                  style={{ left: x, top: y, width: COL_W, height: NODE_H }}
                  className={`absolute px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-slate-900 bg-white border-slate-900'
                      : hasConflict
                      ? 'bg-red-50/90 border-red-300 hover:border-red-500'
                      : c.type === 'TOPIC'
                      ? 'bg-teal-50/85 border-teal-300 hover:border-teal-500'
                      : 'bg-blue-50/70 border-blue-200 hover:border-blue-400'
                  } ${dimmed ? 'opacity-30' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                        c.type === 'TOPIC'
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {c.type === 'TOPIC' ? '통합 주제 허브' : '선수 기능 허브'}
                    </span>
                    {hasConflict ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-red-600">
                        <AlertCircle className="w-3 h-3" /> 위계 역전
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> 정상
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 truncate mt-1 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{c.canonicalName}</span>
                  </div>
                </button>
              );
            })}

            {graph.rightNodes.map(({ item: u, x, y }) => {
              const dimmed = activeConceptId && !activeConnectedUnitIds.has(u.id);
              return (
                <button
                  key={`right-${u.id}`}
                  type="button"
                  onClick={() => onSelectUnit(u.id)}
                  style={{ left: x, top: y, width: COL_W, height: NODE_H }}
                  className={`absolute px-3 py-2 rounded-lg border bg-white text-left transition-opacity cursor-pointer hover:border-blue-500 ${
                    dimmed ? 'opacity-25 border-slate-200' : 'border-slate-300 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`px-1.5 py-0.2 text-[10px] font-semibold rounded border ${
                        SUBJECT_BADGE_STYLE[u.subject]
                      }`}
                    >
                      {u.subject} {u.semester}-{u.unitNumber}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {u.plannedWeekStart}~{u.plannedWeekEnd}주
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 truncate mt-1">
                    {u.title}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
