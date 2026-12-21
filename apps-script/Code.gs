/**
 * CurriGraph 3학년 통합 DB — Google Apps Script Web App API
 *
 * 보안 원칙:
 * - 비밀 토큰(CURRI_SECRET_TOKEN)은 절대 코드에 하드코딩하지 않고
 *   PropertiesService.getScriptProperties()에서만 읽습니다.
 * - 모든 doGet / doPost 요청은 토큰 일치 여부를 검증한 뒤 처리합니다.
 * - POST 요청은 브라우저 CORS preflight를 피하기 위해 text/plain JSON 바디를 파싱합니다.
 */

// === 드라이브 폴더 상수 (sync_drive_sheets.py가 실제 생성된 폴더 ID로 자동 동기화) ===
const HUB_ROOT_FOLDER_ID = '14IMOTXcqFnAUh2CyRn1xrTG2LVgD_rdk';
const CURRICULUM_FOLDER_ID = '1ZgRtHWEqKnRkTtu9Ge9LQlUDOmYNt3nO';
const TEXTBOOKS_FOLDER_ID = '1I2EMJhI_p654sJmZw7UFOV3H28vxcbD5';
const DATABASE_FOLDER_ID = '1Kz-GKiEgbEyCBJ7MQY9eUIo1hRoaKrCm';
const OUTPUTS_ROOT_FOLDER_ID = '1L6tAlETxIN2DXynDWpyYh50knlCppsii';
const OUTPUTS_SEM1_FOLDER_ID = '1IZo_D1ec49nayZNoZrGWA9Jt6ZoaSuCL';
const OUTPUTS_SEM2_FOLDER_ID = '17eBN-ylCO2NHj-P8EXkMAJ1hujnPQa7n';
const OUTPUTS_TEMPLATES_FOLDER_ID = '144SM41keDwzzOmfhjgIhd2E_piyksh-T';

const TOKEN_PROPERTY_KEY = 'CURRI_SECRET_TOKEN';

// === 8개 시트 정의 및 정확 컬럼 헤더 ===
const SHEET_NAMES = {
  UNITS: '01_단원_연간계획',
  LESSONS: '02_차시_세부목록',
  THEMES: '03_프로젝트_재구성',
  RECOMMENDATIONS: '04_추천_시나리오뱅크',
  EDGES: '05_위계_및_연계',
  STANDARDS: '06_성취기준_달성현황',
  CONCEPTS: '07_핵심개념_사전',
  SOURCES: '08_교과서_원문링크',
  CONTENT_ATOMS: '09_해체_내용원자',
  ADVANCED_MODULES: '10_고급_주제모듈',
};

const SHEET_HEADERS = {
  '01_단원_연간계획': ['단원ID', '교과', '학기', '단원번호', '단원명', '기본시작주', '기본종료주', '계획시작주', '계획종료주', '시수', '소속프로젝트ID', '배치상태', '성취기준JSON', '단원요약', '키워드JSON', '지도개념JSON', '요구개념JSON'],
  '02_차시_세부목록': ['차시ID', '단원ID', '교과', '학기', '단원명', '차시번호', '학습주제', '원시수', '쪽수', '달성상태', '소속프로젝트ID', '통합슬롯ID'],
  '03_프로젝트_재구성': ['프로젝트ID', '학기', '시작주', '종료주', '프로젝트명', '핵심질문', '포함단원JSON', '원시수', '편성시수', '절감시수', '전개메모', '색상', '전용폴더ID', '전용폴더URL', '출처추천ID', '차시통합편성JSON', '보류차시JSON'],
  '04_추천_시나리오뱅크': ['추천ID', '학기', '유형', '추천프로젝트명', '핵심질문', '묶음단원JSON', '권장시작주', '권장종료주', '예상절감시수', '추천근거', '핵심성취기준JSON', '해소위계JSON', '색상', '채택여부'],
  '05_위계_및_연계': ['엣지ID', '유형', '선행단원ID', '후행단원ID', '핵심개념JSON', '강도', '근거설명', '출처', '검토상태', '해결모드', '브릿지메모'],
  '06_성취기준_달성현황': ['성취기준ID', '교과', '영역', '구분', '달성상태', '연결단원수', '연결단원JSON', '성취기준내용', '핵심아이디어', '지식이해', '과정기능', '가치태도', '원문URL'],
  '07_핵심개념_사전': ['개념ID', '개념명', '영역', '설명'],
  '08_교과서_원문링크': ['구분', '교과', '학기', '제목_파일명', '상세정보', '드라이브ID', '드라이브URL', '용량Bytes'],
  '09_해체_내용원자': ['원자ID', '교과', '영역', '권장학기', '교수내용명', '핵심지식범위', '핵심기능범위', '교과서쪽수범위', '순수시수', '원단원ID', '원단원명', '원차시JSON', '성취기준JSON', '선수원자JSON', '주제태그JSON', '배당주제ID'],
  '10_고급_주제모듈': ['주제ID', '학기', '시작주', '종료주', '대주제명', '핵심질문', '배당원자JSON', '추가활동JSON', '총편성시수', '색상', '전용폴더ID', '전용폴더URL', '설계메모'],
};

const SHEET_HEADER_COLORS = {
  '01_단원_연간계획': '#1E3A5F',
  '02_차시_세부목록': '#0F766E',
  '03_프로젝트_재구성': '#1D4ED8',
  '04_추천_시나리오뱅크': '#7C3AED',
  '05_위계_및_연계': '#B45309',
  '06_성취기준_달성현황': '#047857',
  '07_핵심개념_사전': '#4338CA',
  '08_교과서_원문링크': '#334155',
  '09_해체_내용원자': '#0F766E',
  '10_고급_주제모듈': '#0369A1',
};

// === 스프레드시트 커스텀 메뉴 ===
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('CurriGraph 관리')
    .addItem('비밀 토큰 생성/보기', 'showOrCreateSecretToken')
    .addItem('비밀 토큰 재발급', 'regenerateSecretToken')
    .addSeparator()
    .addItem('시트 서식 정렬', 'formatAllSheets')
    .addToUi();
}

function getSecretToken_() {
  return PropertiesService.getScriptProperties().getProperty(TOKEN_PROPERTY_KEY) || '';
}

function generateToken_() {
  return 'cg_' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

function showOrCreateSecretToken() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty(TOKEN_PROPERTY_KEY);
  let created = false;
  if (!token) {
    token = generateToken_();
    props.setProperty(TOKEN_PROPERTY_KEY, token);
    created = true;
  }
  const ui = SpreadsheetApp.getUi();
  const title = created ? 'CurriGraph 비밀 토큰 생성 완료' : 'CurriGraph 비밀 토큰';
  const msg = '아래 토큰을 웹앱의 [드라이브 연결] 설정에 입력하세요.\n\n' + token + '\n\n(외부 공개 저장소에 커밋하지 마세요.)';
  ui.alert(title, msg, ui.ButtonSet.OK);
}

function regenerateSecretToken() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.alert(
    '비밀 토큰 재발급',
    '새 토큰을 발급하면 기존 웹앱 연결이 해제됩니다. 계속할까요?',
    ui.ButtonSet.YES_NO
  );
  if (res !== ui.Button.YES) return;
  const token = generateToken_();
  PropertiesService.getScriptProperties().setProperty(TOKEN_PROPERTY_KEY, token);
  ui.alert('새 비밀 토큰 발급 완료', token, ui.ButtonSet.OK);
}

function formatAllSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_HEADERS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    const headers = SHEET_HEADERS[name];
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange
      .setBackground(SHEET_HEADER_COLORS[name] || '#1E293B')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true);
    sheet.setFrozenRows(1);
    sheet.setRowHeight(1, 32);
    if (sheet.getMaxRows() >= 2) {
      sheet.autoResizeColumns(1, headers.length);
      for (let c = 1; c <= headers.length; c++) {
        const w = sheet.getColumnWidth(c);
        if (w < 84) sheet.setColumnWidth(c, 84);
        if (w > 340) sheet.setColumnWidth(c, 340);
      }
    }
  });
  SpreadsheetApp.getActiveSpreadsheet().toast('8개 시트 서식 정렬이 완료되었습니다.', 'CurriGraph');
}

// === 공통 응답·검증 유틸 ===
function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifyToken_(candidate) {
  const expected = getSecretToken_();
  if (!expected) {
    return { ok: false, error: 'SECRET_TOKEN_NOT_INITIALIZED' };
  }
  if (!candidate || typeof candidate !== 'string' || candidate.length !== expected.length) {
    return { ok: false, error: 'UNAUTHORIZED' };
  }
  // constant-time-like comparison
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ candidate.charCodeAt(i);
  }
  return diff === 0 ? { ok: true } : { ok: false, error: 'UNAUTHORIZED' };
}

function parseJsonSafe_(val, fallback) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch (err) {
    return fallback;
  }
}

function toNumberOrNull_(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function readSheetObjects_(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (row.every(function (cell) { return cell === '' || cell === null; })) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    rows.push(obj);
  }
  return rows;
}

function writeSheetMatrix_(ss, sheetName, rows) {
  const headers = SHEET_HEADERS[sheetName];
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  sheet.clearContents();
  const matrix = [headers].concat(rows);
  sheet.getRange(1, 1, matrix.length, headers.length).setValues(matrix);
  sheet.setFrozenRows(1);
}

// === Drive 폴더 유틸 ===
function listFilesInFolder_(folderId) {
  const folder = DriveApp.getFolderById(folderId);
  const files = [];
  const fileIter = folder.getFiles();
  while (fileIter.hasNext()) {
    const f = fileIter.next();
    files.push({
      id: f.getId(),
      name: f.getName(),
      mimeType: f.getMimeType(),
      sizeBytes: f.getSize(),
      url: f.getUrl(),
      updatedAt: f.getLastUpdated().toISOString(),
      kind: 'file',
    });
  }
  const subIter = folder.getFolders();
  while (subIter.hasNext()) {
    const sub = subIter.next();
    files.push({
      id: sub.getId(),
      name: sub.getName(),
      mimeType: 'application/vnd.google-apps.folder',
      sizeBytes: 0,
      url: sub.getUrl(),
      updatedAt: sub.getLastUpdated().toISOString(),
      kind: 'folder',
    });
  }
  return {
    folderId: folder.getId(),
    folderName: folder.getName(),
    folderUrl: folder.getUrl(),
    items: files,
  };
}

function getSemesterOutputsFolderId_(semester) {
  if (Number(semester) === 1 && OUTPUTS_SEM1_FOLDER_ID && OUTPUTS_SEM1_FOLDER_ID.indexOf('REPLACE_') !== 0) {
    return OUTPUTS_SEM1_FOLDER_ID;
  }
  if (Number(semester) === 2 && OUTPUTS_SEM2_FOLDER_ID && OUTPUTS_SEM2_FOLDER_ID.indexOf('REPLACE_') !== 0) {
    return OUTPUTS_SEM2_FOLDER_ID;
  }
  return OUTPUTS_ROOT_FOLDER_ID;
}

function sanitizeFolderName_(name) {
  return String(name || '').replace(/[\\/:*?"<>|]/g, '_').trim();
}

function getOrCreateSubfolder_(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) {
    return { folder: iter.next(), created: false };
  }
  return { folder: parentFolder.createFolder(name), created: true };
}

function buildSourcesFromRows_(ss, sourceRows) {
  const curriculumDocs = [];
  const collectionsBySubject = {};

  sourceRows.forEach(function (r) {
    const kind = String(r['구분'] || '').trim();
    const subject = String(r['교과'] || '').trim();
    const semester = String(r['학기'] || '').trim();
    const title = String(r['제목_파일명'] || '').trim();
    const detail = String(r['상세정보'] || '').trim();
    const driveId = String(r['드라이브ID'] || '').trim();
    const driveUrl = String(r['드라이브URL'] || '').trim();
    const sizeBytes = toNumberOrNull_(r['용량Bytes']) || 0;

    if (kind === '교육과정원문') {
      const parts = detail.split('·').map(function (p) { return p.trim(); });
      curriculumDocs.push({
        id: driveId || title,
        bookNo: parts[0] || '',
        subject: subject,
        title: title,
        noticeNo: parts[1] || '',
        driveFileId: driveId,
        driveUrl: driveUrl,
        sizeBytes: sizeBytes,
      });
    } else if (kind.indexOf('교과서') === 0) {
      if (!collectionsBySubject[subject]) {
        collectionsBySubject[subject] = {
          subject: subject,
          status: 'complete',
          coverage: '',
          items: [],
        };
      }
      const itemKindMatch = kind.match(/\(([^)]+)\)/);
      collectionsBySubject[subject].items.push({
        name: title,
        kind: itemKindMatch ? itemKindMatch[1] : 'file',
        semester: semester,
        targetId: driveId,
        url: driveUrl,
        note: detail,
      });
    }
  });

  return {
    updatedAt: new Date().toISOString(),
    driveFolders: {
      root: {
        id: HUB_ROOT_FOLDER_ID,
        name: 'CurriGraph_교육과정_재구성',
        url: 'https://drive.google.com/drive/folders/' + HUB_ROOT_FOLDER_ID,
      },
      curriculum: {
        id: CURRICULUM_FOLDER_ID,
        name: '01_현행_2022개정_교육과정_원문',
        url: 'https://drive.google.com/drive/folders/' + CURRICULUM_FOLDER_ID,
      },
      textbooks: {
        id: TEXTBOOKS_FOLDER_ID,
        name: '02_3학년_교과서_모음',
        url: 'https://drive.google.com/drive/folders/' + TEXTBOOKS_FOLDER_ID,
      },
      database: {
        id: DATABASE_FOLDER_ID,
        name: '03_앱_데이터베이스',
        url: 'https://drive.google.com/drive/folders/' + DATABASE_FOLDER_ID,
      },
      spreadsheet: {
        id: ss.getId(),
        name: ss.getName(),
        url: ss.getUrl(),
      },
      outputs: {
        id: OUTPUTS_ROOT_FOLDER_ID,
        name: '04_수업_산출물_및_활동지',
        url: 'https://drive.google.com/drive/folders/' + OUTPUTS_ROOT_FOLDER_ID,
      },
      outputsSem1: {
        id: OUTPUTS_SEM1_FOLDER_ID,
        name: '1학기_프로젝트',
        url: 'https://drive.google.com/drive/folders/' + OUTPUTS_SEM1_FOLDER_ID,
      },
      outputsSem2: {
        id: OUTPUTS_SEM2_FOLDER_ID,
        name: '2학기_프로젝트',
        url: 'https://drive.google.com/drive/folders/' + OUTPUTS_SEM2_FOLDER_ID,
      },
      outputsTemplates: {
        id: OUTPUTS_TEMPLATES_FOLDER_ID,
        name: '공통_양식',
        url: 'https://drive.google.com/drive/folders/' + OUTPUTS_TEMPLATES_FOLDER_ID,
      },
    },
    curriculumDocs: curriculumDocs,
    textbookCollections: Object.keys(collectionsBySubject).map(function (k) { return collectionsBySubject[k]; }),
    missingTextbooks: [],
  };
}

// === loadAll: 8개 시트 → JSON 무손실 복원 ===
function loadAllData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const unitRows = readSheetObjects_(ss, SHEET_NAMES.UNITS);
  const lessonRows = readSheetObjects_(ss, SHEET_NAMES.LESSONS);
  const themeRows = readSheetObjects_(ss, SHEET_NAMES.THEMES);
  const recRows = readSheetObjects_(ss, SHEET_NAMES.RECOMMENDATIONS);
  const edgeRows = readSheetObjects_(ss, SHEET_NAMES.EDGES);
  const stdRows = readSheetObjects_(ss, SHEET_NAMES.STANDARDS);
  const conceptRows = readSheetObjects_(ss, SHEET_NAMES.CONCEPTS);
  const sourceRows = readSheetObjects_(ss, SHEET_NAMES.SOURCES);
  const atomRows = readSheetObjects_(ss, SHEET_NAMES.CONTENT_ATOMS);
  const advModuleRows = readSheetObjects_(ss, SHEET_NAMES.ADVANCED_MODULES);

  // Group lessons by unitId
  const lessonsByUnit = {};
  lessonRows.forEach(function (r) {
    const uid = String(r['단원ID'] || '').trim();
    if (!uid) return;
    if (!lessonsByUnit[uid]) lessonsByUnit[uid] = [];
    const pagesRaw = String(r['쪽수'] || '').trim();
    let pages = [];
    if (pagesRaw) {
      pages = pagesRaw.split(/[~,\-]/).map(function (p) { return Number(p.trim()); }).filter(function (n) { return !isNaN(n); });
    }
    lessonsByUnit[uid].push({
      lessonId: String(r['차시ID'] || '').trim(),
      lessonNo: toNumberOrNull_(r['차시번호']) || (lessonsByUnit[uid].length + 1),
      title: String(r['학습주제'] || ''),
      hours: toNumberOrNull_(r['원시수']) || 0,
      pages: pages,
      status: String(r['달성상태'] || ''),
      themeId: String(r['소속프로젝트ID'] || '') || null,
      slotId: String(r['통합슬롯ID'] || '') || null,
    });
  });

  Object.keys(lessonsByUnit).forEach(function (uid) {
    lessonsByUnit[uid].sort(function (a, b) { return a.lessonNo - b.lessonNo; });
  });

  const units = unitRows.map(function (r) {
    const uid = String(r['단원ID'] || '').trim();
    const rawLessons = lessonsByUnit[uid] || [];
    return {
      id: uid,
      subject: String(r['교과'] || ''),
      semester: toNumberOrNull_(r['학기']) || 1,
      unitNumber: String(r['단원번호'] || ''),
      title: String(r['단원명'] || ''),
      defaultWeekStart: toNumberOrNull_(r['기본시작주']) || 1,
      defaultWeekEnd: toNumberOrNull_(r['기본종료주']) || 1,
      plannedWeekStart: toNumberOrNull_(r['계획시작주']) || 1,
      plannedWeekEnd: toNumberOrNull_(r['계획종료주']) || 1,
      totalHours: toNumberOrNull_(r['시수']) || 0,
      standardIds: parseJsonSafe_(r['성취기준JSON'], []),
      unitSummary: String(r['단원요약'] || ''),
      themeKeywords: parseJsonSafe_(r['키워드JSON'], []),
      teachesConcepts: parseJsonSafe_(r['지도개념JSON'], []),
      requiresConcepts: parseJsonSafe_(r['요구개념JSON'], []),
      themeId: String(r['소속프로젝트ID'] || '') || null,
      placementStatus: String(r['배치상태'] || ''),
      lessons: rawLessons.map(function (l) {
        return {
          lessonNo: l.lessonNo,
          title: l.title,
          hours: l.hours,
          pages: l.pages,
        };
      }),
    };
  });

  const themes = themeRows.map(function (r) {
    return {
      id: String(r['프로젝트ID'] || '').trim(),
      semester: toNumberOrNull_(r['학기']) || 1,
      plannedWeekStart: toNumberOrNull_(r['시작주']) || 1,
      plannedWeekEnd: toNumberOrNull_(r['종료주']) || 1,
      title: String(r['프로젝트명'] || ''),
      drivingQuestion: String(r['핵심질문'] || ''),
      unitIds: parseJsonSafe_(r['포함단원JSON'], []),
      originalHours: toNumberOrNull_(r['원시수']) || 0,
      plannedHours: toNumberOrNull_(r['편성시수']) || 0,
      savedHours: toNumberOrNull_(r['절감시수']) || 0,
      sequenceMemo: String(r['전개메모'] || ''),
      color: String(r['색상'] || '#2563EB'),
      driveFolderId: String(r['전용폴더ID'] || '') || null,
      driveFolderUrl: String(r['전용폴더URL'] || '') || null,
      sourceRecommendationId: String(r['출처추천ID'] || '') || null,
      integratedSchedule: parseJsonSafe_(r['차시통합편성JSON'], []),
      omittedLessonIds: parseJsonSafe_(r['보류차시JSON'], []),
    };
  });

  const recommendations = recRows.map(function (r) {
    return {
      id: String(r['추천ID'] || '').trim(),
      semester: toNumberOrNull_(r['학기']) || 1,
      category: String(r['유형'] || '주제융합'),
      title: String(r['추천프로젝트명'] || ''),
      drivingQuestion: String(r['핵심질문'] || ''),
      unitIds: parseJsonSafe_(r['묶음단원JSON'], []),
      recommendedWeekStart: toNumberOrNull_(r['권장시작주']) || 1,
      recommendedWeekEnd: toNumberOrNull_(r['권장종료주']) || 1,
      expectedSavedHours: toNumberOrNull_(r['예상절감시수']) || 0,
      rationale: String(r['추천근거'] || ''),
      keyStandardIds: parseJsonSafe_(r['핵심성취기준JSON'], []),
      resolvesEdgeIds: parseJsonSafe_(r['해소위계JSON'], []),
      color: String(r['색상'] || '#2563EB'),
      adopted: String(r['채택여부'] || '') === '채택됨' || r['채택여부'] === true,
    };
  });

  const edges = edgeRows.map(function (r) {
    const resMode = String(r['해결모드'] || '').trim();
    const bridgeMemo = String(r['브릿지메모'] || '').trim();
    return {
      id: String(r['엣지ID'] || '').trim(),
      type: String(r['유형'] || 'REQUIRES'),
      sourceUnitId: String(r['선행단원ID'] || '').trim(),
      targetUnitId: String(r['후행단원ID'] || '').trim(),
      conceptIds: parseJsonSafe_(r['핵심개념JSON'], []),
      strength: String(r['강도'] || 'must'),
      rationale: String(r['근거설명'] || ''),
      origin: String(r['출처'] || ''),
      reviewStatus: String(r['검토상태'] || 'approved'),
      resolution: resMode ? { mode: resMode, bridgeMemo: bridgeMemo || null } : null,
    };
  });

  const standards = stdRows.map(function (r) {
    return {
      id: String(r['성취기준ID'] || '').trim(),
      subject: String(r['교과'] || ''),
      domain: String(r['영역'] || ''),
      scope: String(r['구분'] || ''),
      status: String(r['달성상태'] || ''),
      linkedUnitCount: toNumberOrNull_(r['연결단원수']) || 0,
      linkedUnitIds: parseJsonSafe_(r['연결단원JSON'], []),
      text: String(r['성취기준내용'] || ''),
      coreIdea: String(r['핵심아이디어'] || ''),
      elements: {
        knowledge: String(r['지식이해'] || ''),
        process: String(r['과정기능'] || ''),
        values: String(r['가치태도'] || ''),
      },
      driveUrl: String(r['원문URL'] || ''),
    };
  });

  const concepts = conceptRows.map(function (r) {
    return {
      id: String(r['개념ID'] || '').trim(),
      canonicalName: String(r['개념명'] || ''),
      category: String(r['영역'] || ''),
      description: String(r['설명'] || ''),
    };
  });

  const sourceLinks = sourceRows.map(function (r) {
    return {
      kind: String(r['구분'] || ''),
      subject: String(r['교과'] || ''),
      semester: String(r['학기'] || ''),
      title: String(r['제목_파일명'] || ''),
      detail: String(r['상세정보'] || ''),
      driveId: String(r['드라이브ID'] || ''),
      driveUrl: String(r['드라이브URL'] || ''),
      sizeBytes: toNumberOrNull_(r['용량Bytes']) || 0,
    };
  });

  const sources = buildSourcesFromRows_(ss, sourceRows);

  const content_atoms = atomRows.map(function (r) {
    return {
      id: String(r['원자ID'] || '').trim(),
      subject: String(r['교과'] || ''),
      domain: String(r['영역'] || ''),
      recommendedSemester: toNumberOrNull_(r['권장학기']) || 1,
      title: String(r['교수내용명'] || ''),
      knowledgeScope: String(r['핵심지식범위'] || ''),
      skillScope: String(r['핵심기능범위'] || ''),
      textbookScope: String(r['교과서쪽수범위'] || ''),
      coreHours: toNumberOrNull_(r['순수시수']) || 1,
      sourceUnitId: String(r['원단원ID'] || '').trim(),
      sourceUnitTitle: String(r['원단원명'] || ''),
      sourceLessonIds: parseJsonSafe_(r['원차시JSON'], []),
      standardIds: parseJsonSafe_(r['성취기준JSON'], []),
      prerequisiteAtomIds: parseJsonSafe_(r['선수원자JSON'], []),
      themeTags: parseJsonSafe_(r['주제태그JSON'], []),
    };
  });

  const advanced_modules = advModuleRows.map(function (r) {
    return {
      id: String(r['주제ID'] || '').trim(),
      semester: toNumberOrNull_(r['학기']) || 1,
      plannedWeekStart: toNumberOrNull_(r['시작주']) || 1,
      plannedWeekEnd: toNumberOrNull_(r['종료주']) || 1,
      title: String(r['대주제명'] || ''),
      drivingQuestion: String(r['핵심질문'] || ''),
      atomIds: parseJsonSafe_(r['배당원자JSON'], []),
      customActivities: parseJsonSafe_(r['추가활동JSON'], []),
      color: String(r['색상'] || '#0D9488'),
      driveFolderId: String(r['전용폴더ID'] || '') || null,
      driveFolderUrl: String(r['전용폴더URL'] || '') || null,
      memo: String(r['설계메모'] || ''),
    };
  });

  return {
    updatedAt: new Date().toISOString(),
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    folders: {
      hubRootId: HUB_ROOT_FOLDER_ID,
      curriculumId: CURRICULUM_FOLDER_ID,
      textbooksId: TEXTBOOKS_FOLDER_ID,
      databaseId: DATABASE_FOLDER_ID,
      outputsRootId: OUTPUTS_ROOT_FOLDER_ID,
      outputsSem1Id: OUTPUTS_SEM1_FOLDER_ID,
      outputsSem2Id: OUTPUTS_SEM2_FOLDER_ID,
      outputsTemplatesId: OUTPUTS_TEMPLATES_FOLDER_ID,
    },
    counts: {
      units: units.length,
      lessons: lessonRows.length,
      themes: themes.length,
      recommendations: recommendations.length,
      edges: edges.length,
      standards: standards.length,
      concepts: concepts.length,
      sources: sourceLinks.length,
      content_atoms: content_atoms.length,
      advanced_modules: advanced_modules.length,
    },
    units: units,
    themes: themes,
    recommendations: recommendations,
    edges: edges,
    standards: standards,
    concepts: concepts,
    sourceLinks: sourceLinks,
    sources: sources,
    content_atoms: content_atoms,
    advanced_modules: advanced_modules,
  };
}

// === saveAll / saveFile 공통: JSON payload → 시트 반영 ===
function readUnitHoursFallback_(ss) {
  const map = {};
  readSheetObjects_(ss, SHEET_NAMES.UNITS).forEach(function (r) {
    const uid = String(r['단원ID'] || '').trim();
    if (uid) map[uid] = { id: uid, totalHours: toNumberOrNull_(r['시수']) || 0 };
  });
  return map;
}

function saveAllData_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const units = Array.isArray(payload.units) ? payload.units : null;
  const themes = Array.isArray(payload.themes) ? payload.themes : null;
  const recommendations = Array.isArray(payload.recommendations) ? payload.recommendations : null;
  const edges = Array.isArray(payload.edges) ? payload.edges : null;
  const concepts = Array.isArray(payload.concepts) ? payload.concepts : null;
  const standards = Array.isArray(payload.standards) ? payload.standards : null;
  const contentAtoms = Array.isArray(payload.content_atoms) ? payload.content_atoms : null;
  const advModules = Array.isArray(payload.advanced_modules) ? payload.advanced_modules : null;
  const unitMap = units ? {} : readUnitHoursFallback_(ss);
  const updatedCounts = {};

  if (units) {
    units.forEach(function (u) { unitMap[u.id] = u; });
  }

  // Build lesson/unit -> themeId, slotId map from themes
  const unitThemeMap = {};
  const lessonSlotMap = {};
  const adoptedRecIds = {};
  if (themes) {
    themes.forEach(function (t) {
      if (t.sourceRecommendationId) adoptedRecIds[t.sourceRecommendationId] = true;
      (t.unitIds || []).forEach(function (uid) { unitThemeMap[uid] = t.id; });
      (t.integratedSchedule || []).forEach(function (slot) {
        (slot.sourceLessonIds || []).forEach(function (lid) {
          lessonSlotMap[lid] = { themeId: t.id, slotId: slot.slotId };
        });
      });
    });
  }

  if (units) {
    const unitRows = units.map(function (u) {
      const themeId = unitThemeMap[u.id] || u.themeId || '';
      const status = themeId ? '프로젝트통합' : (u.plannedWeekStart !== u.defaultWeekStart ? '이동됨' : '기본배치');
      return [
        u.id,
        u.subject || '',
        u.semester || 1,
        u.unitNumber || '',
        u.title || '',
        u.defaultWeekStart || 1,
        u.defaultWeekEnd || 1,
        u.plannedWeekStart || u.defaultWeekStart || 1,
        u.plannedWeekEnd || u.defaultWeekEnd || 1,
        u.totalHours || 0,
        themeId,
        status,
        JSON.stringify(u.standardIds || []),
        u.unitSummary || '',
        JSON.stringify(u.themeKeywords || []),
        JSON.stringify(u.teachesConcepts || []),
        JSON.stringify(u.requiresConcepts || []),
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.UNITS, unitRows);
    updatedCounts.units = unitRows.length;

    const lessonRows = [];
    units.forEach(function (u) {
      (u.lessons || []).forEach(function (l, idx) {
        const lid = u.id + '_L' + ('0' + (idx + 1)).slice(-2);
        const mapping = lessonSlotMap[lid] || {};
        const pagesStr = Array.isArray(l.pages) && l.pages.length
          ? (l.pages.length === 2 && l.pages[0] !== l.pages[1] ? l.pages[0] + '~' + l.pages[1] : String(l.pages[0]))
          : '';
        lessonRows.push([
          lid,
          u.id,
          u.subject || '',
          u.semester || 1,
          u.title || '',
          l.lessonNo || (idx + 1),
          l.title || '',
          l.hours || 0,
          pagesStr,
          mapping.slotId ? '편성됨' : '기본배치',
          mapping.themeId || unitThemeMap[u.id] || '',
          mapping.slotId || '',
        ]);
      });
    });
    writeSheetMatrix_(ss, SHEET_NAMES.LESSONS, lessonRows);
    updatedCounts.lessons = lessonRows.length;
  }

  if (themes) {
    const themeRows = themes.map(function (t) {
      const origHours = (t.unitIds || []).reduce(function (acc, uid) {
        return acc + ((unitMap[uid] && unitMap[uid].totalHours) || 0);
      }, 0) || t.originalHours || 0;
      const schedHours = Array.isArray(t.integratedSchedule) && t.integratedSchedule.length
        ? t.integratedSchedule.reduce(function (acc, s) { return acc + (Number(s.hours) || 0); }, 0)
        : Math.max(0, origHours - (Number(t.savedHours) || 0));
      const sem = t.semester || ((t.plannedWeekStart || 1) <= 17 ? 1 : 2);
      return [
        t.id,
        sem,
        t.plannedWeekStart || 1,
        t.plannedWeekEnd || 1,
        t.title || '',
        t.drivingQuestion || '',
        JSON.stringify(t.unitIds || []),
        origHours,
        schedHours,
        Number(t.savedHours) || 0,
        t.sequenceMemo || '',
        t.color || '#2563EB',
        t.driveFolderId || '',
        t.driveFolderUrl || '',
        t.sourceRecommendationId || '',
        JSON.stringify(t.integratedSchedule || []),
        JSON.stringify(t.omittedLessonIds || []),
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.THEMES, themeRows);
    updatedCounts.themes = themeRows.length;
  }

  if (recommendations) {
    const recRows = recommendations.map(function (r) {
      const isAdopted = Boolean(r.adopted || adoptedRecIds[r.id]);
      return [
        r.id,
        r.semester || 1,
        r.category || '주제융합',
        r.title || '',
        r.drivingQuestion || '',
        JSON.stringify(r.unitIds || []),
        r.recommendedWeekStart || 1,
        r.recommendedWeekEnd || 1,
        r.expectedSavedHours || 0,
        r.rationale || '',
        JSON.stringify(r.keyStandardIds || []),
        JSON.stringify(r.resolvesEdgeIds || []),
        r.color || '#2563EB',
        isAdopted ? '채택됨' : '후보',
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.RECOMMENDATIONS, recRows);
    updatedCounts.recommendations = recRows.length;
  }

  if (edges) {
    const edgeRows = edges.map(function (e) {
      const res = e.resolution || {};
      return [
        e.id,
        e.type || 'REQUIRES',
        e.sourceUnitId || '',
        e.targetUnitId || '',
        JSON.stringify(e.conceptIds || []),
        e.strength || 'must',
        e.rationale || '',
        e.origin || '',
        e.reviewStatus || 'approved',
        res.mode || '',
        res.bridgeMemo || '',
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.EDGES, edgeRows);
    updatedCounts.edges = edgeRows.length;
  }

  if (concepts) {
    const conceptRows = concepts.map(function (c) {
      return [
        c.id,
        c.canonicalName || '',
        c.category || '',
        c.description || '',
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.CONCEPTS, conceptRows);
    updatedCounts.concepts = conceptRows.length;
  }

  if (standards) {
    const linkedByStd = {};
    if (units) {
      units.forEach(function (u) {
        (u.standardIds || []).forEach(function (sid) {
          if (!linkedByStd[sid]) linkedByStd[sid] = [];
          if (linkedByStd[sid].indexOf(u.id) === -1) linkedByStd[sid].push(u.id);
        });
      });
    } else {
      readSheetObjects_(ss, SHEET_NAMES.UNITS).forEach(function (r) {
        const uid = String(r['단원ID'] || '').trim();
        parseJsonSafe_(r['성취기준JSON'], []).forEach(function (sid) {
          if (!linkedByStd[sid]) linkedByStd[sid] = [];
          if (linkedByStd[sid].indexOf(uid) === -1) linkedByStd[sid].push(uid);
        });
      });
    }
    const stdRows = standards.map(function (s) {
      const linked = (linkedByStd[s.id] || s.linkedUnitIds || []).slice().sort();
      const elems = s.elements || {};
      const fmtElem = function (v) {
        return Array.isArray(v) ? v.join(' / ') : String(v || '');
      };
      return [
        s.id,
        s.subject || '',
        s.domain || '',
        linked.length ? '3학년핵심' : (s.scope || '3~4학년군(4학년예정)'),
        linked.length ? '편성완료' : (s.status || '미연결'),
        linked.length,
        JSON.stringify(linked),
        s.text || '',
        s.coreIdea || '',
        fmtElem(elems.knowledge),
        fmtElem(elems.process),
        fmtElem(elems.values),
        s.driveUrl || '',
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.STANDARDS, stdRows);
    updatedCounts.standards = stdRows.length;
  }

  const assignedModuleByAtom = {};
  if (advModules) {
    advModules.forEach(function (m) {
      (m.atomIds || []).forEach(function (aid) {
        if (!assignedModuleByAtom[aid]) assignedModuleByAtom[aid] = m.id;
      });
    });
  } else if (contentAtoms) {
    readSheetObjects_(ss, SHEET_NAMES.ADVANCED_MODULES).forEach(function (r) {
      const mid = String(r['주제ID'] || '').trim();
      parseJsonSafe_(r['배당원자JSON'], []).forEach(function (aid) {
        if (!assignedModuleByAtom[aid]) assignedModuleByAtom[aid] = mid;
      });
    });
  }

  if (contentAtoms) {
    const atomRowsOut = contentAtoms.map(function (a) {
      return [
        a.id,
        a.subject || '',
        a.domain || '',
        a.recommendedSemester || 1,
        a.title || '',
        a.knowledgeScope || '',
        a.skillScope || '',
        a.textbookScope || '',
        Number(a.coreHours) || 1,
        a.sourceUnitId || '',
        a.sourceUnitTitle || '',
        JSON.stringify(a.sourceLessonIds || []),
        JSON.stringify(a.standardIds || []),
        JSON.stringify(a.prerequisiteAtomIds || []),
        JSON.stringify(a.themeTags || []),
        assignedModuleByAtom[a.id] || '',
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.CONTENT_ATOMS, atomRowsOut);
    updatedCounts.content_atoms = atomRowsOut.length;
  }

  if (advModules) {
    const atomHoursMap = {};
    if (contentAtoms) {
      contentAtoms.forEach(function (a) { atomHoursMap[a.id] = Number(a.coreHours) || 1; });
    } else {
      readSheetObjects_(ss, SHEET_NAMES.CONTENT_ATOMS).forEach(function (r) {
        const aid = String(r['원자ID'] || '').trim();
        if (aid) atomHoursMap[aid] = toNumberOrNull_(r['순수시수']) || 1;
      });
    }
    const modRowsOut = advModules.map(function (m) {
      const atomH = (m.atomIds || []).reduce(function (s, aid) { return s + (atomHoursMap[aid] || 0); }, 0);
      const actH = (m.customActivities || []).reduce(function (s, act) { return s + (Number(act.hours) || 0); }, 0);
      return [
        m.id,
        m.semester || 1,
        m.plannedWeekStart || 1,
        m.plannedWeekEnd || 1,
        m.title || '',
        m.drivingQuestion || '',
        JSON.stringify(m.atomIds || []),
        JSON.stringify(m.customActivities || []),
        atomH + actH,
        m.color || '#0D9488',
        m.driveFolderId || '',
        m.driveFolderUrl || '',
        m.memo || '',
      ];
    });
    writeSheetMatrix_(ss, SHEET_NAMES.ADVANCED_MODULES, modRowsOut);
    updatedCounts.advanced_modules = modRowsOut.length;

    // Also update 배당주제ID column in 09_해체_내용원자 when only advanced_modules saved
    if (!contentAtoms) {
      const aSheet = ss.getSheetByName(SHEET_NAMES.CONTENT_ATOMS);
      if (aSheet && aSheet.getLastRow() >= 2) {
        const headers = aSheet.getRange(1, 1, 1, aSheet.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
        const idCol = headers.indexOf('원자ID') + 1;
        const modCol = headers.indexOf('배당주제ID') + 1;
        if (idCol > 0 && modCol > 0) {
          const ids = aSheet.getRange(2, idCol, aSheet.getLastRow() - 1, 1).getValues();
          const out = ids.map(function (row) { return [assignedModuleByAtom[String(row[0]).trim()] || '']; });
          aSheet.getRange(2, modCol, out.length, 1).setValues(out);
        }
      }
    }
  }

  return { ok: true, updatedAt: new Date().toISOString(), updatedCounts: updatedCounts };
}

function saveSingleFile_(fileName, payload) {
  const key = String(fileName || '').trim().replace(/\.json$/i, '');
  const allowed = ['units', 'themes', 'recommendations', 'edges', 'concepts', 'standards', 'content_atoms', 'advanced_modules'];
  if (allowed.indexOf(key) === -1) {
    return { ok: false, error: 'INVALID_FILE_NAME', fileName: fileName };
  }
  if (!Array.isArray(payload)) {
    return { ok: false, error: 'INVALID_PAYLOAD_EXPECTED_ARRAY', fileName: key };
  }
  const partial = {};
  partial[key] = payload;
  return Object.assign({ action: 'saveFile', fileName: key }, saveAllData_(partial));
}

// === doGet ===
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const auth = verifyToken_(params.token);
    if (!auth.ok) return jsonResponse_(auth);

    const action = String(params.action || 'ping');

    if (action === 'ping') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse_({
        ok: true,
        action: 'ping',
        spreadsheetId: ss.getId(),
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        sheets: ss.getSheets().map(function (s) { return s.getName(); }),
        folders: {
          outputsRootId: OUTPUTS_ROOT_FOLDER_ID,
          outputsSem1Id: OUTPUTS_SEM1_FOLDER_ID,
          outputsSem2Id: OUTPUTS_SEM2_FOLDER_ID,
          outputsTemplatesId: OUTPUTS_TEMPLATES_FOLDER_ID,
        },
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'loadAll') {
      return jsonResponse_(Object.assign({ ok: true, action: 'loadAll' }, loadAllData_()));
    }

    if (action === 'listFolderFiles') {
      const folderId = String(params.folderId || '').trim();
      if (!folderId) return jsonResponse_({ ok: false, error: 'MISSING_FOLDER_ID' });
      const listing = listFilesInFolder_(folderId);
      return jsonResponse_(Object.assign({ ok: true, action: 'listFolderFiles', files: listing.items }, listing));
    }

    if (action === 'listOutputs') {
      const sections = [
        { key: 'sem1', label: '1학기_프로젝트', folderId: OUTPUTS_SEM1_FOLDER_ID },
        { key: 'sem2', label: '2학기_프로젝트', folderId: OUTPUTS_SEM2_FOLDER_ID },
        { key: 'templates', label: '공통_양식', folderId: OUTPUTS_TEMPLATES_FOLDER_ID },
      ];
      const result = {};
      sections.forEach(function (sec) {
        if (!sec.folderId || sec.folderId.indexOf('REPLACE_') === 0) {
          result[sec.key] = { label: sec.label, folderId: null, items: [] };
          return;
        }
        const listing = listFilesInFolder_(sec.folderId);
        // Include 1-level nested project folders
        const enriched = listing.items.map(function (item) {
          if (item.kind === 'folder') {
            const inner = listFilesInFolder_(item.id);
            return Object.assign({}, item, { children: inner.items });
          }
          return item;
        });
        result[sec.key] = Object.assign({ label: sec.label }, listing, { items: enriched });
      });
      return jsonResponse_({
        ok: true,
        action: 'listOutputs',
        rootFolderId: OUTPUTS_ROOT_FOLDER_ID,
        sections: result,
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse_({ ok: false, error: 'UNKNOWN_ACTION', action: action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// === doPost ===
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    const auth = verifyToken_(body.token);
    if (!auth.ok) return jsonResponse_(auth);

    const action = String(body.action || '');

    if (action === 'saveFile') {
      return jsonResponse_(saveSingleFile_(body.fileName, body.payload));
    }

    if (action === 'uploadDriveFile') {
      const folderId = String(body.folderId || OUTPUTS_ROOT_FOLDER_ID).trim();
      const fileName = sanitizeFolderName_(body.fileName || ('output_' + Date.now() + '.html'));
      const mimeType = String(body.mimeType || 'text/html');
      const folder = DriveApp.getFolderById(folderId);
      let blob;
      if (body.contentBase64) {
        blob = Utilities.newBlob(Utilities.base64Decode(body.contentBase64), mimeType, fileName);
      } else {
        blob = Utilities.newBlob(String(body.contentText || ''), mimeType, fileName);
      }
      // Replace existing file with same name in same folder to keep clean outputs
      const existing = folder.getFilesByName(fileName);
      while (existing.hasNext()) {
        existing.next().setTrashed(true);
      }
      const created = folder.createFile(blob);
      return jsonResponse_({
        ok: true,
        action: 'uploadDriveFile',
        file: {
          id: created.getId(),
          name: created.getName(),
          url: created.getUrl(),
          sizeBytes: created.getSize(),
          mimeType: created.getMimeType(),
          folderId: folderId,
        },
      });
    }

    if (action === 'saveAll') {
      const payload = body.data || body.payload || {};
      return jsonResponse_(Object.assign({ action: 'saveAll' }, saveAllData_(payload)));
    }

    if (action === 'createProjectFolder') {
      const themeId = String(body.themeId || body.projectId || '').trim();
      const title = String(body.title || themeId || '새_프로젝트').trim();
      const semester = Number(body.semester) === 2 ? 2 : 1;
      if (!themeId) return jsonResponse_({ ok: false, error: 'MISSING_THEME_ID' });

      const parentId = getSemesterOutputsFolderId_(semester);
      const parentFolder = DriveApp.getFolderById(parentId);
      const folderName = sanitizeFolderName_(themeId + '_' + title);
      const folderRes = getOrCreateSubfolder_(parentFolder, folderName);
      const folderId = folderRes.folder.getId();
      const folderUrl = folderRes.folder.getUrl();

      // Update matching row in 10_고급_주제모듈 or 03_프로젝트_재구성
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let rowUpdated = false;
      const targets = [
        { name: SHEET_NAMES.ADVANCED_MODULES, idHeader: '주제ID' },
        { name: SHEET_NAMES.THEMES, idHeader: '프로젝트ID' },
      ];
      for (let t = 0; t < targets.length && !rowUpdated; t++) {
        const sheet = ss.getSheetByName(targets[t].name);
        if (sheet && sheet.getLastRow() >= 2) {
          const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
          const idCol = headers.indexOf(targets[t].idHeader) + 1;
          const folderIdCol = headers.indexOf('전용폴더ID') + 1;
          const folderUrlCol = headers.indexOf('전용폴더URL') + 1;
          if (idCol > 0 && folderIdCol > 0 && folderUrlCol > 0) {
            const ids = sheet.getRange(2, idCol, sheet.getLastRow() - 1, 1).getValues();
            for (let i = 0; i < ids.length; i++) {
              if (String(ids[i][0]).trim() === themeId) {
                const targetRow = i + 2;
                sheet.getRange(targetRow, folderIdCol).setValue(folderId);
                sheet.getRange(targetRow, folderUrlCol).setValue(folderUrl);
                rowUpdated = true;
                break;
              }
            }
          }
        }
      }

      return jsonResponse_({
        ok: true,
        action: 'createProjectFolder',
        themeId: themeId,
        projectId: themeId,
        semester: semester,
        folderId: folderId,
        folderUrl: folderUrl,
        folderName: folderName,
        created: folderRes.created,
        sheetRowUpdated: rowUpdated,
      });
    }

    return jsonResponse_({ ok: false, error: 'UNKNOWN_ACTION', action: action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
