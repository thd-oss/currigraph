import { isEdgeInConflict } from './graphLogic.js';

export const SUBJECT_NODE_COLOR = {
  국어: '#FB7185',
  수학: '#38BDF8',
  사회: '#FBBF24',
  과학: '#34D399',
  도덕: '#22D3EE',
  음악: '#FB923C',
  미술: '#FACC15',
  체육: '#A3E635',
  영어: '#60A5FA',
};

const EDGE_PALETTE = {
  conflict: '#F87171',
  bridge: '#FBBF24',
  requires: '#F5C451',
  thematic: '#2DD4BF',
  ignored: '#64748B',
};

const FOV = 620;
const CAMERA_DIST = 540;
const CLUSTER_RADIUS = 190;
const LABEL_PAD_X = 6;
const LABEL_PAD_Y = 3;

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function makeVec(x, y, z) {
  return { x, y, z };
}

export function buildSpatialSimulation(units, edges) {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const activeSubjects = Array.from(new Set(units.map((u) => u.subject)));
  const subjectAnchor = new Map();

  activeSubjects.forEach((subj, idx) => {
    const angle = (idx / Math.max(1, activeSubjects.length)) * Math.PI * 2 - Math.PI / 2;
    const tilt = ((idx % 2 === 0 ? 1 : -1) * 42);
    subjectAnchor.set(
      subj,
      makeVec(Math.cos(angle) * CLUSTER_RADIUS, tilt, Math.sin(angle) * CLUSTER_RADIUS)
    );
  });

  const degreeById = new Map(units.map((u) => [u.id, 0]));
  const conflictCountById = new Map(units.map((u) => [u.id, 0]));
  const simEdges = [];

  for (const e of edges) {
    if (!unitMap.has(e.sourceUnitId) || !unitMap.has(e.targetUnitId)) continue;
    const conflict = isEdgeInConflict(e, unitMap);
    const bridged = e.type === 'REQUIRES' && e.resolution?.mode === 'bridged';
    const ignored = e.type === 'REQUIRES' && e.resolution?.mode === 'ignored';
    degreeById.set(e.sourceUnitId, (degreeById.get(e.sourceUnitId) || 0) + 1);
    degreeById.set(e.targetUnitId, (degreeById.get(e.targetUnitId) || 0) + 1);
    if (conflict) {
      conflictCountById.set(e.sourceUnitId, (conflictCountById.get(e.sourceUnitId) || 0) + 1);
      conflictCountById.set(e.targetUnitId, (conflictCountById.get(e.targetUnitId) || 0) + 1);
    }
    simEdges.push({
      edge: e,
      sourceId: e.sourceUnitId,
      targetId: e.targetUnitId,
      conflict,
      bridged,
      ignored,
      kind: conflict ? 'conflict' : bridged ? 'bridge' : ignored ? 'ignored' : e.type === 'THEMATIC' ? 'thematic' : 'requires',
    });
  }

  const nodes = units.map((u) => {
    const anchor = subjectAnchor.get(u.subject) || makeVec(0, 0, 0);
    const semY = u.semester === 1 ? -46 : 46;
    const r1 = hashStr(u.id + ':x') - 0.5;
    const r2 = hashStr(u.id + ':y') - 0.5;
    const r3 = hashStr(u.id + ':z') - 0.5;
    const deg = degreeById.get(u.id) || 0;
    const conf = conflictCountById.get(u.id) || 0;
    return {
      id: u.id,
      unit: u,
      x: anchor.x + r1 * 120,
      y: anchor.y + semY + r2 * 95,
      z: anchor.z + r3 * 120,
      vx: 0,
      vy: 0,
      vz: 0,
      anchor,
      semY,
      degree: deg,
      conflictCount: conf,
      radius: Math.min(10.5, 4.2 + Math.sqrt(deg) * 1.9 + (conf > 0 ? 1.2 : 0)),
      color: SUBJECT_NODE_COLOR[u.subject] || '#CBD5E1',
      screenX: 0,
      screenY: 0,
      depth: 0,
      scale: 1,
      screenR: 4,
    };
  });

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const linkedEdges = simEdges
    .map((se) => ({ ...se, s: nodeMap.get(se.sourceId), t: nodeMap.get(se.targetId) }))
    .filter((se) => se.s && se.t);

  const stepPhysics = (alpha = 1) => {
    const nLen = nodes.length;
    for (let i = 0; i < nLen; i += 1) {
      const a = nodes[i];
      for (let j = i + 1; j < nLen; j += 1) {
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dz = b.z - a.z;
        const distSq = dx * dx + dy * dy + dz * dz + 60;
        const dist = Math.sqrt(distSq);
        const force = (1650 / distSq) * alpha;
        dx /= dist;
        dy /= dist;
        dz /= dist;
        a.vx -= dx * force;
        a.vy -= dy * force;
        a.vz -= dz * force;
        b.vx += dx * force;
        b.vy += dy * force;
        b.vz += dz * force;
      }
    }

    for (const se of linkedEdges) {
      const a = se.s;
      const b = se.t;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const targetLen = se.conflict ? 148 : se.kind === 'thematic' ? 162 : 138;
      const k = (se.conflict ? 0.022 : 0.015) * alpha;
      const f = (dist - targetLen) * k;
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;
      a.vx += nx * f;
      a.vy += ny * f;
      a.vz += nz * f;
      b.vx -= nx * f;
      b.vy -= ny * f;
      b.vz -= nz * f;
    }

    for (const n of nodes) {
      // 교과 클러스터 소프트 앵커 + 원점 중력
      n.vx += (n.anchor.x * 0.72 - n.x) * 0.014 * alpha;
      n.vy += (n.anchor.y + n.semY * 0.55 - n.y) * 0.016 * alpha;
      n.vz += (n.anchor.z * 0.72 - n.z) * 0.014 * alpha;
      n.vx += -n.x * 0.002 * alpha;
      n.vy += -n.y * 0.002 * alpha;
      n.vz += -n.z * 0.002 * alpha;

      n.vx *= 0.84;
      n.vy *= 0.84;
      n.vz *= 0.84;
      n.x += n.vx;
      n.y += n.vy;
      n.z += n.vz;
    }
  };

  // 초기 120틱 사전 안정화
  for (let i = 0; i < 120; i += 1) {
    stepPhysics(1 - i / 160);
  }

  // 구면 경계 정규화
  let maxR = 1;
  for (const n of nodes) {
    maxR = Math.max(maxR, Math.hypot(n.x, n.y, n.z));
  }
  const normScale = maxR > 255 ? 255 / maxR : 1;
  for (const n of nodes) {
    n.x *= normScale;
    n.y *= normScale;
    n.z *= normScale;
  }

  // 연결 차수 상위 허브 ID 집합 (기본 Smart LOD 라벨 후보)
  const hubIds = new Set(
    [...nodes]
      .sort((a, b) => (b.conflictCount * 2 + b.degree) - (a.conflictCount * 2 + a.degree))
      .slice(0, 12)
      .map((n) => n.id)
  );

  return { nodes, nodeMap, edges: linkedEdges, subjectAnchor, hubIds, stepPhysics };
}

function projectPoint(x, y, z, cam, cx, cy) {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const rx = x * cosY - z * sinY;
  const rz1 = x * sinY + z * cosY;
  const ry = y * cosP - rz1 * sinP;
  const rz = y * sinP + rz1 * cosP;

  const zDist = CAMERA_DIST / cam.zoom + rz;
  const safeZ = Math.max(80, zDist);
  const scale = FOV / safeZ;
  return {
    sx: cx + rx * scale,
    sy: cy + ry * scale,
    depth: rz,
    scale,
  };
}

function getArcControl(s, t, cam, cx, cy) {
  const mx = (s.x + t.x) * 0.5;
  const my = (s.y + t.y) * 0.5;
  const mz = (s.z + t.z) * 0.5;
  const len = Math.hypot(mx, my, mz) || 1;
  const bow = Math.min(72, Math.hypot(t.x - s.x, t.y - s.y, t.z - s.z) * 0.24);
  return projectPoint(
    mx + (mx / len) * bow,
    my + (my / len) * bow,
    mz + (mz / len) * bow,
    cam,
    cx,
    cy
  );
}

function boxesOverlap(a, b) {
  return !(a.r < b.l || a.l > b.r || a.b < b.t || a.t > b.b);
}

function shortenLabel(title) {
  const cleaned = title.replace(/^\d+\.\s*/, '').replace(/^(독서|매체)\s*단원:\s*/, '');
  return cleaned.length > 11 ? `${cleaned.slice(0, 10)}…` : cleaned;
}

export function renderSpatialGraph(ctx, width, height, sim, cam, state, timeSec) {
  const {
    relationFilter,
    subjectFilter,
    hoveredUnitId,
    selectedUnitId,
    hoveredEdgeId,
    selectedEdgeId,
    previewUnitIds,
    reducedMotion,
  } = state;

  const previewSet = previewUnitIds instanceof Set
    ? previewUnitIds
    : Array.isArray(previewUnitIds) && previewUnitIds.length > 0
      ? new Set(previewUnitIds)
      : null;
  const hasPreview = Boolean(previewSet && previewSet.size > 0);

  const cx = width * 0.5;
  const cy = height * 0.5;

  // 미드나잇 차콜 방사형 배경
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(width, height) * 0.68);
  bg.addColorStop(0, '#101A2E');
  bg.addColorStop(0.55, '#090F1C');
  bg.addColorStop(1, '#050810');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 은은한 궤도 링 가이드 (구면 깊이 참조)
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.min(width, height) * 0.36 * cam.zoom, Math.min(width, height) * 0.14 * cam.zoom, -0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 모든 노드 3D → 2D 투영
  for (const n of sim.nodes) {
    const p = projectPoint(n.x, n.y, n.z, cam, cx, cy);
    n.screenX = p.sx;
    n.screenY = p.sy;
    n.depth = p.depth;
    n.scale = p.scale;
    n.screenR = Math.max(3, n.radius * p.scale);
  }

  // 필터된 엣지 및 포커스 이웃 집합 계산
  const focusUnitId = hoveredUnitId || selectedUnitId || null;
  const focusEdgeId = hoveredEdgeId || selectedEdgeId || null;

  const activeEdges = [];
  const connectedUnitIds = new Set();
  if (focusUnitId) connectedUnitIds.add(focusUnitId);

  for (const se of sim.edges) {
    if (relationFilter === 'CONFLICT' && !se.conflict) continue;
    if (relationFilter === 'THEMATIC' && se.kind !== 'thematic') continue;
    if (subjectFilter !== 'ALL' && se.s.unit.subject !== subjectFilter && se.t.unit.subject !== subjectFilter) continue;

    const isHitEdge = focusEdgeId === se.edge.id;
    const isHitUnit = focusUnitId && (se.sourceId === focusUnitId || se.targetId === focusUnitId);
    const isPreviewEdge = hasPreview && previewSet.has(se.sourceId) && previewSet.has(se.targetId);
    if (isHitEdge) {
      connectedUnitIds.add(se.sourceId);
      connectedUnitIds.add(se.targetId);
    } else if (isHitUnit) {
      connectedUnitIds.add(se.sourceId);
      connectedUnitIds.add(se.targetId);
    }
    const ctrl = getArcControl(se.s, se.t, cam, cx, cy);
    activeEdges.push({
      se,
      ctrl,
      isHit: Boolean(isHitEdge || isHitUnit),
      isPreviewEdge,
      avgDepth: (se.s.depth + se.t.depth) * 0.5,
    });
  }

  const hasSpotlight = Boolean(focusUnitId || focusEdgeId);

  // 프리뷰 단원 군집 소프트 외곽 글로우
  if (hasPreview) {
    const pNodes = sim.nodes.filter((n) => previewSet.has(n.id));
    if (pNodes.length >= 2) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const pn of pNodes) {
        if (pn.screenX < minX) minX = pn.screenX;
        if (pn.screenX > maxX) maxX = pn.screenX;
        if (pn.screenY < minY) minY = pn.screenY;
        if (pn.screenY > maxY) maxY = pn.screenY;
      }
      const gcx = (minX + maxX) * 0.5;
      const gcy = (minY + maxY) * 0.5;
      const rx = Math.max(46, (maxX - minX) * 0.5 + 34);
      const ry = Math.max(38, (maxY - minY) * 0.5 + 30);
      const pulse = reducedMotion ? 1 : 0.94 + Math.sin(timeSec * 2.2) * 0.06;

      ctx.save();
      const halo = ctx.createRadialGradient(gcx, gcy, 8, gcx, gcy, Math.max(rx, ry) * pulse);
      halo.addColorStop(0, 'rgba(45, 212, 191, 0.14)');
      halo.addColorStop(0.65, 'rgba(251, 191, 36, 0.07)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(gcx, gcy, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.32)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(gcx, gcy, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 교과 섹터 앵커 워터마크 (먼 배경에 은은한 공간 좌표)
  ctx.save();
  ctx.font = '600 11px "Pretendard Variable", Pretendard, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [subj, anchor] of sim.subjectAnchor.entries()) {
    const p = projectPoint(anchor.x * 1.18, anchor.y * 1.05, anchor.z * 1.18, cam, cx, cy);
    const depthAlpha = Math.max(0.18, Math.min(0.62, 0.45 - p.depth / 900));
    const dim = subjectFilter !== 'ALL' && subjectFilter !== subj;
    ctx.globalAlpha = dim ? 0.08 : hasSpotlight ? depthAlpha * 0.45 : depthAlpha;
    ctx.fillStyle = SUBJECT_NODE_COLOR[subj] || '#CBD5E1';
    ctx.fillText(subj, p.sx, p.sy);
  }
  ctx.restore();

  // 엣지 그리기 (먼 것부터 정렬)
  activeEdges.sort((a, b) => a.avgDepth - b.avgDepth);
  for (const item of activeEdges) {
    const { se, ctrl, isHit, isPreviewEdge } = item;
    let baseColor = EDGE_PALETTE[se.kind] || '#94A3B8';
    const depthFactor = Math.max(0.28, Math.min(1, 0.72 + item.avgDepth / 580));

    let alpha;
    let lw;
    if (hasPreview) {
      if (isPreviewEdge) {
        baseColor = se.kind === 'thematic' ? '#2DD4BF' : '#FBBF24';
        alpha = 0.96;
        lw = se.conflict ? 2.8 : 2.4;
      } else if (hasSpotlight && isHit) {
        alpha = 0.75;
        lw = 1.8;
      } else {
        alpha = 0.08;
        lw = 0.7;
      }
    } else if (hasSpotlight) {
      alpha = isHit ? 0.94 : 0.07;
      lw = isHit ? (se.conflict ? 2.6 : 2.1) : 0.7;
    } else {
      alpha = (se.conflict ? 0.72 : se.kind === 'thematic' ? 0.42 : 0.46) * depthFactor;
      lw = (se.conflict ? 1.7 : 1.1) * Math.max(0.75, Math.min(1.25, (se.s.scale + se.t.scale) * 0.45));
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(se.s.screenX, se.s.screenY);
    ctx.quadraticCurveTo(ctrl.sx, ctrl.sy, se.t.screenX, se.t.screenY);
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = lw;
    ctx.globalAlpha = alpha;
    if (!isPreviewEdge && (se.kind === 'bridge' || se.kind === 'ignored')) {
      ctx.setLineDash([5, 4]);
    } else if (!isPreviewEdge && se.kind === 'thematic' && !isHit) {
      ctx.setLineDash([3, 3]);
    }
    if (isPreviewEdge || isHit || (!hasSpotlight && !hasPreview && se.conflict)) {
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = isPreviewEdge ? 12 : isHit ? 10 : 5;
    }
    ctx.stroke();

    // 위계 역전 방향 에너지 펄스 광점
    if (se.conflict && !reducedMotion && ((!hasSpotlight && !hasPreview) || isHit || isPreviewEdge)) {
      const t = (timeSec * 0.42 + hashStr(se.edge.id)) % 1;
      const inv = 1 - t;
      const px = inv * inv * se.s.screenX + 2 * inv * t * ctrl.sx + t * t * se.t.screenX;
      const py = inv * inv * se.s.screenY + 2 * inv * t * ctrl.sy + t * t * se.t.screenY;
      ctx.setLineDash([]);
      ctx.globalAlpha = isHit ? 1 : 0.82;
      ctx.fillStyle = '#FFE4E6';
      ctx.shadowColor = '#F87171';
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(px, py, isHit ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 노드 그리기 (먼 것부터)
  const sortedNodes = [...sim.nodes].sort((a, b) => a.depth - b.depth);
  const previewPulse = reducedMotion ? 1 : 0.9 + Math.sin(timeSec * 3.0) * 0.1;
  for (const n of sortedNodes) {
    const matchesSubject = subjectFilter === 'ALL' || n.unit.subject === subjectFilter;
    const isConnected = connectedUnitIds.has(n.id);
    const isFocus = n.id === focusUnitId;
    const isPreview = Boolean(hasPreview && previewSet.has(n.id));
    const depthAlpha = Math.max(0.32, Math.min(1, 0.78 + n.depth / 520));

    let alpha = depthAlpha;
    if (!matchesSubject) alpha = 0.14;
    if (hasPreview && !isPreview) alpha = Math.min(alpha, 0.22);
    if (hasSpotlight && !isConnected && !isPreview) alpha = Math.min(alpha, 0.16);
    if (isFocus || isPreview || (hasSpotlight && isConnected)) alpha = 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    // 외곽 발광
    const glowMul = isFocus ? 3.1 : isPreview ? 3.0 * previewPulse : 2.2;
    const glow = ctx.createRadialGradient(
      n.screenX,
      n.screenY,
      n.screenR * 0.25,
      n.screenX,
      n.screenY,
      n.screenR * glowMul
    );
    glow.addColorStop(0, isPreview ? '#2DD4BF' : n.color);
    if (isPreview) glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.35)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(n.screenX, n.screenY, n.screenR * glowMul, 0, Math.PI * 2);
    ctx.fill();

    // 코어 구체
    ctx.fillStyle = n.color;
    ctx.beginPath();
    ctx.arc(n.screenX, n.screenY, n.screenR, 0, Math.PI * 2);
    ctx.fill();

    // 코어 하이라이트
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(n.screenX - n.screenR * 0.28, n.screenY - n.screenR * 0.28, n.screenR * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // 충돌 링 or 프리뷰 링 or 포커스 링
    if (isPreview) {
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(n.screenX, n.screenY, n.screenR + 3.6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(n.screenX, n.screenY, n.screenR + 6.4 * previewPulse, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isFocus) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(n.screenX, n.screenY, n.screenR + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (n.conflictCount > 0 && alpha > 0.4) {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(n.screenX, n.screenY, n.screenR + 2.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Smart LOD 라벨링 (겹침 방지 AABB)
  const labelCandidates = [];
  for (const n of sortedNodes) {
    const isFocus = n.id === focusUnitId;
    const isPreview = Boolean(hasPreview && previewSet.has(n.id));
    const isNeighbor = hasSpotlight && connectedUnitIds.has(n.id);
    const isHub = !hasSpotlight && !hasPreview && sim.hubIds.has(n.id);
    if (!isFocus && !isPreview && !isNeighbor && !isHub) continue;
    if (subjectFilter !== 'ALL' && !hasSpotlight && !isPreview && n.unit.subject !== subjectFilter) continue;
    const priority = isFocus ? 1000 : isPreview ? 800 + n.degree : isNeighbor ? 500 + n.degree : n.conflictCount * 10 + n.degree;
    labelCandidates.push({ n, isFocus: isFocus || isPreview, isPreview, isNeighbor, priority });
  }
  labelCandidates.sort((a, b) => b.priority - a.priority || b.n.depth - a.n.depth);

  const placed = [];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const cand of labelCandidates) {
    const { n, isFocus } = cand;
    const text = shortenLabel(n.unit.title);
    ctx.font = isFocus
      ? '700 12px "Pretendard Variable", Pretendard, sans-serif'
      : '500 10.5px "Pretendard Variable", Pretendard, sans-serif';
    const tw = ctx.measureText(text).width;
    const th = isFocus ? 19 : 16;
    const lx = n.screenX;
    const ly = n.screenY - n.screenR - th * 0.68 - 3;
    const box = {
      l: lx - tw * 0.5 - LABEL_PAD_X,
      r: lx + tw * 0.5 + LABEL_PAD_X,
      t: ly - th * 0.5 - LABEL_PAD_Y,
      b: ly + th * 0.5 + LABEL_PAD_Y,
    };
    if (!isFocus && placed.some((b) => boxesOverlap(box, b))) continue;
    placed.push(box);

    ctx.globalAlpha = isFocus ? 0.98 : 0.88;
    ctx.fillStyle = isFocus ? 'rgba(15, 23, 42, 0.96)' : 'rgba(9, 15, 28, 0.82)';
    ctx.strokeStyle = isFocus ? n.color : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = isFocus ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.roundRect(box.l, box.t, box.r - box.l, box.b - box.t, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isFocus ? '#F8FAFC' : '#E2E8F0';
    ctx.fillText(text, lx, ly + 0.5);
  }
  ctx.restore();

  return activeEdges;
}

export function hitTestNode(nodes, mx, my) {
  let best = null;
  let bestDepth = -Infinity;
  for (const n of nodes) {
    const dist = Math.hypot(mx - n.screenX, my - n.screenY);
    if (dist <= Math.max(10, n.screenR + 6) && n.depth > bestDepth) {
      best = n;
      bestDepth = n.depth;
    }
  }
  return best;
}

export function hitTestEdge(activeEdges, mx, my) {
  let best = null;
  let bestDist = 8;
  for (const item of activeEdges) {
    const { se, ctrl } = item;
    for (let i = 1; i < 16; i += 1) {
      const t = i / 16;
      const inv = 1 - t;
      const px = inv * inv * se.s.screenX + 2 * inv * t * ctrl.sx + t * t * se.t.screenX;
      const py = inv * inv * se.s.screenY + 2 * inv * t * ctrl.sy + t * t * se.t.screenY;
      const d = Math.hypot(mx - px, my - py);
      if (d < bestDist) {
        bestDist = d;
        best = se.edge;
      }
    }
  }
  return best;
}
