export const IS_STATIC_MODE = !import.meta.env?.DEV;

const STORAGE_KEY = 'currigraph:v1:overrides';
const BRIDGE_CONFIG_KEY = 'currigraph:v1:bridge';
const EDITABLE_KEYS = new Set([
  'units',
  'edges',
  'themes',
  'concepts',
  'recommendations',
  'content_atoms',
  'advanced_modules',
]);
const BRIDGE_TIMEOUT_MS = 20000;
const BRIDGE_POST_CONTENT_TYPE = 'text/plain;charset=utf-8';
const CONNECT_HASH_PREFIX = 'connect=';

let currentDatasetVersion = null;

function hasStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readStoredEnvelope() {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if ('datasetVersion' in parsed && parsed.overrides && typeof parsed.overrides === 'object') {
      return parsed;
    }
    return { datasetVersion: null, overrides: parsed };
  } catch {
    return null;
  }
}

function normalizeDataset(json) {
  return {
    standards: Array.isArray(json?.standards) ? json.standards : [],
    concepts: Array.isArray(json?.concepts) ? json.concepts : [],
    units: Array.isArray(json?.units) ? json.units : [],
    edges: Array.isArray(json?.edges) ? json.edges : [],
    themes: Array.isArray(json?.themes) ? json.themes : [],
    recommendations: Array.isArray(json?.recommendations) ? json.recommendations : [],
    content_atoms: Array.isArray(json?.content_atoms) ? json.content_atoms : [],
    advanced_modules: Array.isArray(json?.advanced_modules) ? json.advanced_modules : [],
    advanced_templates: Array.isArray(json?.advanced_templates) ? json.advanced_templates : [],
    advanced_presets: Array.isArray(json?.advanced_presets) ? json.advanced_presets : [],
    sources: json?.sources && typeof json.sources === 'object' ? json.sources : null,
  };
}

function decodeBase64Url(encoded) {
  const normalized = String(encoded).replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(paddingLength);

  const binary =
    typeof atob === 'function'
      ? atob(padded)
      : Buffer.from(padded, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function buildBridgeUrl(scriptUrl, params = {}) {
  const url = new URL(scriptUrl);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function fetchWithTimeout(url, options = {}, timeoutMs = BRIDGE_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('드라이브 브리지 응답 시간이 초과되었습니다.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function parseBridgeResponse(res, fallbackMessage) {
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`${fallbackMessage} (응답 형식 오류)`);
  }
  if (!res.ok) {
    throw new Error(json?.error || `${fallbackMessage} (${res.status})`);
  }
  if (json && json.ok === false) {
    throw new Error(json.error || fallbackMessage);
  }
  return json;
}

async function bridgeGet(config, action, params = {}) {
  const targetUrl = buildBridgeUrl(config.scriptUrl, {
    action,
    token: config.token,
    ...params,
  });
  const res = await fetchWithTimeout(targetUrl, { method: 'GET', cache: 'no-cache' });
  return parseBridgeResponse(res, '드라이브 데이터 조회 실패');
}

async function bridgePost(config, action, payload = {}) {
  const res = await fetchWithTimeout(config.scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': BRIDGE_POST_CONTENT_TYPE },
    body: JSON.stringify({
      action,
      token: config.token,
      ...payload,
    }),
  });
  return parseBridgeResponse(res, '드라이브 데이터 저장 실패');
}

function requireBridgeConfig() {
  const config = getBridgeConfig();
  if (!config) {
    throw new Error('드라이브 브리지가 연결되어 있지 않습니다. 연결 설정을 먼저 완료해 주세요.');
  }
  return config;
}

export function getBridgeConfig() {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(BRIDGE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const scriptUrl = typeof parsed?.scriptUrl === 'string' ? parsed.scriptUrl.trim() : '';
    const token = typeof parsed?.token === 'string' ? parsed.token.trim() : '';
    if (!scriptUrl || !token) return null;
    return { scriptUrl, token };
  } catch {
    return null;
  }
}

export function setBridgeConfig({ scriptUrl, token } = {}) {
  const cleanUrl = typeof scriptUrl === 'string' ? scriptUrl.trim() : '';
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanUrl || !cleanToken) {
    throw new Error('웹 앱 URL과 비밀 토큰을 모두 입력해 주세요.');
  }
  try {
    const parsedUrl = new URL(cleanUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error('올바른 웹 앱 URL 형식이 아닙니다.');
    }
  } catch {
    throw new Error('올바른 웹 앱 URL 형식이 아닙니다.');
  }
  const config = { scriptUrl: cleanUrl, token: cleanToken };
  if (hasStorage()) {
    window.localStorage.setItem(BRIDGE_CONFIG_KEY, JSON.stringify(config));
  }
  return config;
}

export function clearBridgeConfig() {
  if (hasStorage()) {
    window.localStorage.removeItem(BRIDGE_CONFIG_KEY);
  }
}

export function isBridgeConfigured() {
  return Boolean(getBridgeConfig());
}

export function consumeConnectHashFromUrl() {
  if (typeof window === 'undefined' || !window.location?.hash) {
    return { connected: false };
  }
  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash.startsWith(CONNECT_HASH_PREFIX) && !rawHash.includes(`&${CONNECT_HASH_PREFIX}`)) {
    return { connected: false };
  }

  const parts = rawHash.split('&');
  const connectPart = parts.find((part) => part.startsWith(CONNECT_HASH_PREFIX));
  if (!connectPart) return { connected: false };

  const encoded = connectPart.slice(CONNECT_HASH_PREFIX.length);
  const stripHash = () => {
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    } catch {
      window.location.hash = '';
    }
  };

  try {
    const decoded = decodeBase64Url(encoded);
    const parsed = JSON.parse(decoded);
    const scriptUrl = parsed?.scriptUrl || parsed?.url || '';
    const token = parsed?.token || '';
    const config = setBridgeConfig({ scriptUrl, token });
    stripHash();
    return { connected: true, config };
  } catch (err) {
    stripHash();
    return { connected: false, error: err?.message || '연결 코드 해석에 실패했습니다.' };
  }
}

export async function loadWorkspaceData() {
  const bridgeConfig = getBridgeConfig();
  if (bridgeConfig) {
    try {
      const json = await bridgeGet(bridgeConfig, 'loadAll');
      const payload = json?.data && typeof json.data === 'object' ? json.data : json;
      if (payload?.datasetVersion) currentDatasetVersion = payload.datasetVersion;
      return {
        data: normalizeDataset(payload),
        hasLocalOverrides: false,
        syncSource: 'bridge',
      };
    } catch (err) {
      console.warn('브리지 데이터 로드 실패, 로컬 소스로 폴백합니다:', err?.message || err);
    }
  }

  if (!IS_STATIC_MODE) {
    const res = await fetch('/api/data');
    if (!res.ok) throw new Error(`데이터 로드 실패 (${res.status})`);
    const json = await res.json();
    currentDatasetVersion = json.datasetVersion || null;
    return {
      data: normalizeDataset(json),
      hasLocalOverrides: false,
      syncSource: 'local-api',
    };
  }

  const res = await fetch('./data/snapshot.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`스냅샷 로드 실패 (${res.status})`);
  const json = await res.json();
  currentDatasetVersion = json.datasetVersion || null;

  const stored = readStoredEnvelope();
  let overrides = {};
  if (stored) {
    if (
      currentDatasetVersion &&
      stored.datasetVersion &&
      stored.datasetVersion !== currentDatasetVersion
    ) {
      if (hasStorage()) window.localStorage.removeItem(STORAGE_KEY);
    } else {
      overrides = stored.overrides || {};
    }
  }

  let hasLocalOverrides = false;
  const merged = normalizeDataset(json);

  for (const key of EDITABLE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(overrides, key) && Array.isArray(overrides[key])) {
      merged[key] = overrides[key];
      hasLocalOverrides = true;
    }
  }

  return {
    data: merged,
    hasLocalOverrides,
    syncSource: hasLocalOverrides ? 'snapshot-override' : 'snapshot',
  };
}

export async function saveWorkspaceFile(fileName, payload) {
  let localSaved = false;

  if (!IS_STATIC_MODE) {
    const res = await fetch(`/api/data/${fileName}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`로컬 파일 저장 실패 (${fileName}, ${res.status})`);
    localSaved = true;
  } else if (EDITABLE_KEYS.has(fileName) && hasStorage()) {
    const stored = readStoredEnvelope();
    const prevOverrides =
      stored &&
      (!currentDatasetVersion ||
        !stored.datasetVersion ||
        stored.datasetVersion === currentDatasetVersion)
        ? stored.overrides || {}
        : {};
    const envelope = {
      datasetVersion: currentDatasetVersion,
      overrides: { ...prevOverrides, [fileName]: payload },
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    localSaved = true;
  }

  const bridgeConfig = getBridgeConfig();
  let bridgeSynced = false;
  if (bridgeConfig && EDITABLE_KEYS.has(fileName)) {
    await bridgePost(bridgeConfig, 'saveFile', { fileName, payload });
    bridgeSynced = true;
  }

  return { ok: true, localSaved, bridgeSynced };
}

export async function syncAllToSheets(data) {
  const config = requireBridgeConfig();
  const normalized = normalizeDataset(data);
  return bridgePost(config, 'saveAll', { data: normalized });
}

export async function pullAllFromSheets() {
  const config = requireBridgeConfig();
  const json = await bridgeGet(config, 'loadAll');
  const payload = json?.data && typeof json.data === 'object' ? json.data : json;
  if (payload?.datasetVersion) currentDatasetVersion = payload.datasetVersion;
  return {
    data: normalizeDataset(payload),
    hasLocalOverrides: false,
    syncSource: 'bridge',
  };
}

export async function testBridgeConnection(scriptUrl, token) {
  const cleanUrl = typeof scriptUrl === 'string' ? scriptUrl.trim() : '';
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanUrl || !cleanToken) {
    throw new Error('웹 앱 URL과 비밀 토큰을 모두 입력해 주세요.');
  }
  return bridgeGet({ scriptUrl: cleanUrl, token: cleanToken }, 'ping');
}

export async function createProjectDriveFolder({ themeId, title, semester }) {
  const config = requireBridgeConfig();
  return bridgePost(config, 'createProjectFolder', { themeId, title, semester });
}

export async function listProjectDriveFiles(folderId) {
  const config = requireBridgeConfig();
  if (!folderId) throw new Error('조회할 폴더 ID가 필요합니다.');
  return bridgeGet(config, 'listFolderFiles', { folderId });
}

export async function listOutputFolders() {
  const config = requireBridgeConfig();
  return bridgeGet(config, 'listOutputs');
}

export async function clearStaticOverrides() {
  if (hasStorage()) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return loadWorkspaceData();
}
