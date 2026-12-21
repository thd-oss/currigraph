export const IS_STATIC_MODE = !import.meta.env.DEV;

const STORAGE_KEY = 'currigraph:v1:overrides';
const EDITABLE_KEYS = new Set(['units', 'edges', 'themes', 'concepts']);

function readOverrides() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function loadWorkspaceData() {
  if (!IS_STATIC_MODE) {
    const res = await fetch('/api/data');
    if (!res.ok) throw new Error(`데이터 로드 실패 (${res.status})`);
    const json = await res.json();
    return {
      data: {
        standards: json.standards || [],
        concepts: json.concepts || [],
        units: json.units || [],
        edges: json.edges || [],
        themes: json.themes || [],
        sources: json.sources || null,
      },
      hasLocalOverrides: false,
    };
  }

  const res = await fetch('./data/snapshot.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`스냅샷 로드 실패 (${res.status})`);
  const json = await res.json();
  const overrides = readOverrides();

  let hasLocalOverrides = false;
  const merged = {
    standards: json.standards || [],
    concepts: json.concepts || [],
    units: json.units || [],
    edges: json.edges || [],
    themes: json.themes || [],
    sources: json.sources || null,
  };

  for (const key of EDITABLE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(overrides, key) && Array.isArray(overrides[key])) {
      merged[key] = overrides[key];
      hasLocalOverrides = true;
    }
  }

  return { data: merged, hasLocalOverrides };
}

export async function saveWorkspaceFile(fileName, payload) {
  if (!IS_STATIC_MODE) {
    const res = await fetch(`/api/data/${fileName}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('파일 쓰기 실패');
    return;
  }

  if (!EDITABLE_KEYS.has(fileName)) return;
  const next = { ...readOverrides(), [fileName]: payload };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function clearStaticOverrides() {
  window.localStorage.removeItem(STORAGE_KEY);
  return loadWorkspaceData();
}
