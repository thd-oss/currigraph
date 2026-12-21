import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, PlusSquare, AlertTriangle, Sparkles } from 'lucide-react';
import { SUBJECTS, isEdgeInConflict } from '../utils/graphLogic.js';
import {
  SUBJECT_NODE_COLOR,
  buildSpatialSimulation,
  renderSpatialGraph,
  hitTestNode,
  hitTestEdge,
} from '../utils/spatialGraphEngine.js';

const DEFAULT_CAM = { yaw: 0.45, pitch: 0.24, zoom: 1.0, velYaw: 0, velPitch: 0 };

export default function ConceptNetworkView({
  units,
  edges,
  selectedUnitId,
  selectedEdgeId,
  previewUnitIds,
  showRecommendations = false,
  onToggleRecommendations,
  onSelectUnit,
  onSelectEdge,
  onBatchCheckUnits,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const simRef = useRef(null);
  const camRef = useRef({ ...DEFAULT_CAM });
  const dragRef = useRef({ active: false, moved: false, lastX: 0, lastY: 0, downX: 0, downY: 0 });
  const lastEdgesRef = useRef([]);
  const hoverRef = useRef({ unitId: null, edgeId: null });

  const [relationFilter, setRelationFilter] = useState('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [autoRotate, setAutoRotate] = useState(true);
  const [hoverInfo, setHoverInfo] = useState({ unitId: null, edgeId: null });

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const edgeMap = useMemo(() => new Map(edges.map((e) => [e.id, e])), [edges]);
  const activeSubjects = useMemo(
    () => SUBJECTS.filter((s) => units.some((u) => u.subject === s)),
    [units]
  );

  useEffect(() => {
    simRef.current = buildSpatialSimulation(units, edges);
  }, [units, edges]);

  const stateRef = useRef({
    relationFilter,
    subjectFilter,
    autoRotate,
    selectedUnitId,
    selectedEdgeId,
    previewUnitIds,
    reducedMotion,
  });
  stateRef.current = {
    relationFilter,
    subjectFilter,
    autoRotate,
    selectedUnitId,
    selectedEdgeId,
    previewUnitIds,
    reducedMotion,
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let rafId = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const cam = camRef.current;
      const st = stateRef.current;

      if (!dragRef.current.active) {
        if (Math.abs(cam.velYaw) > 0.0001 || Math.abs(cam.velPitch) > 0.0001) {
          cam.yaw += cam.velYaw;
          cam.pitch = Math.max(-1.05, Math.min(1.05, cam.pitch + cam.velPitch));
          cam.velYaw *= 0.92;
          cam.velPitch *= 0.92;
        } else if (st.autoRotate && !st.reducedMotion && !hoverRef.current.unitId) {
          cam.yaw += 0.0011 * (dt * 60);
        }
      }

      if (simRef.current) {
        lastEdgesRef.current = renderSpatialGraph(
          ctx,
          width,
          height,
          simRef.current,
          cam,
          {
            relationFilter: st.relationFilter,
            subjectFilter: st.subjectFilter,
            hoveredUnitId: hoverRef.current.unitId,
            selectedUnitId: st.selectedUnitId,
            hoveredEdgeId: hoverRef.current.edgeId,
            selectedEdgeId: st.selectedEdgeId,
            previewUnitIds: st.previewUnitIds,
            reducedMotion: st.reducedMotion,
          },
          now / 1000
        );
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    camRef.current.velYaw = 0;
    camRef.current.velPitch = 0;
    dragRef.current = {
      active: true,
      moved: false,
      lastX: e.clientX,
      lastY: e.clientY,
      downX: e.clientX,
      downY: e.clientY,
    };
  };

  const handlePointerMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const drag = dragRef.current;

    if (drag.active) {
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      if (Math.hypot(e.clientX - drag.downX, e.clientY - drag.downY) > 4) drag.moved = true;
      camRef.current.yaw += dx * 0.0065;
      camRef.current.pitch = Math.max(-1.05, Math.min(1.05, camRef.current.pitch + dy * 0.0055));
      camRef.current.velYaw = dx * 0.0022;
      camRef.current.velPitch = dy * 0.0018;
      canvas.style.cursor = 'grabbing';
      return;
    }

    if (!simRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hitNode = hitTestNode(simRef.current.nodes, mx, my);
    const hitEdge = hitNode ? null : hitTestEdge(lastEdgesRef.current, mx, my);
    const nextUnitId = hitNode?.id || null;
    const nextEdgeId = hitEdge?.id || null;
    canvas.style.cursor = nextUnitId || nextEdgeId ? 'pointer' : 'grab';

    if (nextUnitId !== hoverRef.current.unitId || nextEdgeId !== hoverRef.current.edgeId) {
      hoverRef.current = { unitId: nextUnitId, edgeId: nextEdgeId };
      setHoverInfo({ unitId: nextUnitId, edgeId: nextEdgeId });
    }
  };

  const handlePointerUp = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const drag = dragRef.current;
    drag.active = false;
    canvas.releasePointerCapture?.(e.pointerId);

    if (!drag.moved && simRef.current) {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hitNode = hitTestNode(simRef.current.nodes, mx, my);
      if (hitNode) {
        onSelectUnit(hitNode.id);
        return;
      }
      const hitEdge = hitTestEdge(lastEdgesRef.current, mx, my);
      if (hitEdge) {
        onSelectEdge?.(hitEdge.id);
      }
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.92 : 1.08;
    camRef.current.zoom = Math.max(0.6, Math.min(2.3, camRef.current.zoom * delta));
  };

  const handleResetView = () => {
    camRef.current = { ...DEFAULT_CAM };
    setRelationFilter('ALL');
    setSubjectFilter('ALL');
  };

  const focusUnit = unitMap.get(hoverInfo.unitId || selectedUnitId) || null;
  const focusEdge = !hoverInfo.unitId ? edgeMap.get(hoverInfo.edgeId || selectedEdgeId) || null : null;

  const connectedUnitIds = useMemo(() => {
    if (!selectedUnitId) return [];
    const ids = new Set([selectedUnitId]);
    for (const e of edges) {
      if (e.sourceUnitId === selectedUnitId) ids.add(e.targetUnitId);
      if (e.targetUnitId === selectedUnitId) ids.add(e.sourceUnitId);
    }
    return Array.from(ids);
  }, [selectedUnitId, edges]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full rounded-xl overflow-hidden border border-slate-800/80 bg-[#070B12] select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          if (hoverRef.current.unitId || hoverRef.current.edgeId) {
            hoverRef.current = { unitId: null, edgeId: null };
            setHoverInfo({ unitId: null, edgeId: null });
          }
        }}
        onWheel={handleWheel}
        style={{ touchAction: 'none' }}
        className="block w-full h-full cursor-grab"
      />

      {/* 상단 최소 플로팅 컨트롤 바 */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-950/70 border border-white/10 px-2 py-1.5 backdrop-blur-md">
          {[
            { id: 'ALL', label: '전체' },
            { id: 'CONFLICT', label: '위계 역전' },
            { id: 'THEMATIC', label: '주제 통합' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setRelationFilter(btn.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                relationFilter === btn.id
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <span className="w-px h-4 bg-white/15 mx-1" />

          <button
            type="button"
            onClick={() => setSubjectFilter('ALL')}
            className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
              subjectFilter === 'ALL' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            전체 교과
          </button>
          {activeSubjects.map((subj) => {
            const active = subjectFilter === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(active ? 'ALL' : subj)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                  active ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: SUBJECT_NODE_COLOR[subj] || '#CBD5E1' }}
                />
                {subj}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {selectedUnitId && connectedUnitIds.length >= 2 && (
            <button
              type="button"
              onClick={() => onBatchCheckUnits(connectedUnitIds)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 cursor-pointer"
            >
              <PlusSquare className="w-3.5 h-3.5" />
              연결 {connectedUnitIds.length}개 단원 통합 담기
            </button>
          )}
          {onToggleRecommendations && (
            <button
              type="button"
              onClick={onToggleRecommendations}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border backdrop-blur-md transition-colors cursor-pointer ${
                showRecommendations
                  ? 'bg-teal-500 text-slate-950 border-teal-400'
                  : 'bg-slate-950/75 text-teal-200 border-teal-400/40 hover:bg-teal-500/20'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              추천 시나리오
            </button>
          )}
          <button
            type="button"
            title={autoRotate ? '회전 멈춤' : '자동 회전'}
            aria-label={autoRotate ? '회전 멈춤' : '자동 회전'}
            onClick={() => setAutoRotate((v) => !v)}
            className="p-2 rounded-lg bg-slate-950/70 border border-white/10 text-slate-200 hover:bg-white/10 backdrop-blur-md cursor-pointer"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            title="시점 초기화"
            aria-label="시점 초기화"
            onClick={handleResetView}
            className="p-2 rounded-lg bg-slate-950/70 border border-white/10 text-slate-200 hover:bg-white/10 backdrop-blur-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 하단 좌측 미니멀 범례 */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 rounded-lg bg-slate-950/70 border border-white/10 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-0.5 rounded bg-[#F5C451]" /> 선수
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-0.5 rounded bg-[#F87171]" /> 위계 역전
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-0.5 rounded bg-[#2DD4BF]" /> 주제 통합
        </span>
      </div>

      {/* 하단 우측 포커스 요약 카드 */}
      {(focusUnit || focusEdge) && (
        <div className="pointer-events-none absolute bottom-3 right-3 max-w-xs rounded-lg bg-slate-950/82 border border-white/15 px-3.5 py-2.5 text-xs text-slate-100 backdrop-blur-md">
          {focusUnit ? (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[11px] tabular-nums">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: SUBJECT_NODE_COLOR[focusUnit.subject] }}
                />
                <span className="font-semibold text-slate-200">
                  {focusUnit.subject} {focusUnit.semester}-{focusUnit.unitNumber}
                </span>
                <span className="text-slate-400">
                  {focusUnit.plannedWeekStart}~{focusUnit.plannedWeekEnd}주
                </span>
              </div>
              <div className="font-semibold text-white leading-snug">{focusUnit.title}</div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                {isEdgeInConflict(focusEdge, unitMap) ? (
                  <span className="inline-flex items-center gap-1 text-red-400">
                    <AlertTriangle className="w-3.5 h-3.5" /> 위계 역전
                  </span>
                ) : (
                  <span className={focusEdge.type === 'THEMATIC' ? 'text-teal-300' : 'text-amber-300'}>
                    {focusEdge.type === 'THEMATIC' ? '주제 통합' : '선수 연계'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                {focusEdge.rationale}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
