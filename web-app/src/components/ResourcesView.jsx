import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  BookMarked,
  AlertCircle,
  CheckCircle2,
  Table2,
  RefreshCw,
  Link2,
  Folder,
} from 'lucide-react';
import { SUBJECT_BADGE_STYLE } from '../utils/graphLogic.js';
import { listOutputFolders } from '../utils/dataStore.js';
import TextbookCurriculumView from './TextbookCurriculumView.jsx';

const STATUS_BADGE = {
  complete: {
    label: '완비',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  partial: {
    label: '일부 보유',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

function formatBytes(bytes) {
  if (!bytes) return '-';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function ResourcesView({
  sources,
  standards,
  units = [],
  atoms = [],
  bridgeConnected = false,
  onOpenSyncDialog,
}) {
  const [subTab, setSubTab] = useState('CURRICULUM');
  const [outputData, setOutputData] = useState(null);
  const [outputsLoading, setOutputsLoading] = useState(false);
  const [outputsError, setOutputsError] = useState('');

  const loadOutputs = useCallback(async () => {
    if (!bridgeConnected) return;
    setOutputsLoading(true);
    setOutputsError('');
    try {
      const res = await listOutputFolders();
      setOutputData(res);
    } catch (err) {
      setOutputsError(err?.message || '산출물 목록을 불러오지 못했습니다.');
    } finally {
      setOutputsLoading(false);
    }
  }, [bridgeConnected]);

  useEffect(() => {
    if (bridgeConnected) {
      loadOutputs();
    } else {
      setOutputData(null);
      setOutputsError('');
    }
  }, [bridgeConnected, loadOutputs]);

  const stdCountBySubject = useMemo(() => {
    const map = new Map();
    for (const s of standards || []) {
      map.set(s.subject, (map.get(s.subject) || 0) + 1);
    }
    return map;
  }, [standards]);

  const docs = sources?.curriculumDocs || [];
  const collections = sources?.textbookCollections || [];
  const missing = sources?.missingTextbooks || [];
  const rootFolder = sources?.driveFolders?.root;
  const currFolder = sources?.driveFolders?.curriculum;
  const tbFolder = sources?.driveFolders?.textbooks;
  const spreadsheetMeta = sources?.driveFolders?.spreadsheet;
  const outputsFolder = sources?.driveFolders?.outputs;

  const outputSections = useMemo(() => {
    if (!outputData) return [];
    if (outputData.sections && typeof outputData.sections === 'object') {
      return [outputData.sections.sem1, outputData.sections.sem2, outputData.sections.templates].filter(Boolean);
    }
    if (Array.isArray(outputData.sections)) return outputData.sections;
    if (Array.isArray(outputData.folders)) return outputData.folders;
    return [];
  }, [outputData]);

  const textbookStdCount = useMemo(() => {
    const ids = new Set();
    for (const u of units || []) for (const sid of u.standardIds || []) ids.add(sid);
    for (const a of atoms || []) for (const sid of a.standardIds || []) ids.add(sid);
    return ids.size;
  }, [units, atoms]);

  if (!sources && subTab === 'FILES') {
    return (
      <div className="h-full bg-white border border-slate-200 rounded-xl flex items-center justify-center p-6 text-sm text-slate-500">
        연결된 원문·교과서 목록이 아직 없습니다.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white border border-[var(--border-hairline)] rounded-xl overflow-hidden">
      <div className="no-print px-5 py-3 bg-slate-50 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
          <div className="inline-flex p-0.5 bg-slate-200/75 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSubTab('CURRICULUM')}
              className={`px-3 py-1 rounded-md cursor-pointer whitespace-nowrap ${
                subTab === 'CURRICULUM' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              교과서 교육과정·내용
            </button>
            <button
              type="button"
              onClick={() => setSubTab('FILES')}
              className={`px-3 py-1 rounded-md cursor-pointer whitespace-nowrap ${
                subTab === 'FILES' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              원문 PDF · 드라이브
            </button>
          </div>
          {subTab === 'CURRICULUM' ? (
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                교과서 등재 {textbookStdCount}기준
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                교수학습내용 {atoms.length}개
              </span>
            </>
          ) : (
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                원문 {docs.length}종
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                교과서 {collections.length}교과
              </span>
              {missing.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                  미보유 {missing.length}건
                </span>
              )}
            </>
          )}
        </div>

        {subTab === 'FILES' && rootFolder?.url && (
          <a
            href={rootFolder.url}
            target="_blank"
            rel="noreferrer"
            className="cg-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            드라이브 허브 열기
            <ExternalLink className="w-3 h-3 opacity-80" />
          </a>
        )}
      </div>

      {subTab === 'CURRICULUM' ? (
        <div className="flex-1 min-h-0">
          <TextbookCurriculumView standards={standards} units={units} atoms={atoms} />
        </div>
      ) : (
      <div className="scroll-pane flex-1 overflow-y-auto p-5">
        <div className="max-w-7xl mx-auto w-full space-y-6">
        {(spreadsheetMeta?.url || outputsFolder?.url) && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {spreadsheetMeta?.url && (
              <a
                href={spreadsheetMeta.url}
                target="_blank"
                rel="noreferrer"
                className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50 hover:border-emerald-400 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                    <Table2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-950 truncate">
                      {spreadsheetMeta.name || 'CurriGraph_3학년_통합DB'}
                    </div>
                    <div className="text-[11px] text-emerald-700">통합 스프레드시트 바로가기</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-emerald-700 shrink-0" />
              </a>
            )}
            {outputsFolder?.url && (
              <a
                href={outputsFolder.url}
                target="_blank"
                rel="noreferrer"
                className="p-4 rounded-xl border border-teal-200 bg-teal-50/40 hover:bg-teal-50 hover:border-teal-400 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-teal-100 text-teal-700 shrink-0">
                    <FolderOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-teal-950 truncate">
                      {outputsFolder.name || '04_수업_산출물_및_활동지'}
                    </div>
                    <div className="text-[11px] text-teal-700">수업 산출물 폴더 바로가기</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-teal-700 shrink-0" />
              </a>
            )}
          </section>
        )}

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Folder className="w-4 h-4 text-teal-600" />
              학기별 프로젝트 산출물
            </h2>
            {bridgeConnected ? (
              <button
                type="button"
                disabled={outputsLoading}
                onClick={loadOutputs}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${outputsLoading ? 'animate-spin' : ''}`} />
                새로고침
              </button>
            ) : (
              onOpenSyncDialog && (
                <button
                  type="button"
                  onClick={onOpenSyncDialog}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  드라이브 연결
                </button>
              )
            )}
          </div>

          {!bridgeConnected ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
              연결된 드라이브가 없습니다.
            </div>
          ) : outputsLoading ? (
            <div className="p-4 rounded-xl border border-slate-200 text-xs text-slate-500">
              산출물 목록을 불러오는 중...
            </div>
          ) : outputsError ? (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700">
              {outputsError}
            </div>
          ) : outputSections.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              등록된 프로젝트 산출물 폴더가 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {outputSections.map((sec) => (
                <div
                  key={sec.label || sec.folderId}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{sec.label}</span>
                    {sec.folderUrl && (
                      <a
                        href={sec.folderUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-teal-700 hover:underline"
                      >
                        폴더 <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {(sec.items || []).length === 0 ? (
                    <div className="text-[11px] text-slate-400">비어 있음</div>
                  ) : (
                    <ul className="space-y-1.5">
                      {sec.items.map((item) => (
                        <li key={item.id || item.url} className="text-xs space-y-1">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-50 hover:bg-teal-50 text-slate-800 hover:text-teal-900"
                          >
                            {item.kind === 'folder' ? (
                              <Folder className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span className="truncate flex-1">{item.name}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                          </a>
                          {Array.isArray(item.children) && item.children.length > 0 && (
                            <ul className="pl-5 space-y-1">
                              {item.children.map((child) => (
                                <li key={child.id || child.url}>
                                  <a
                                    href={child.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1.5 text-[11px] text-slate-600 hover:text-teal-800"
                                  >
                                    <FileText className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{child.name}</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-600" />
              현행 2022 개정 교육과정 원문
            </h2>
            {currFolder?.url && (
              <a
                href={currFolder.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                원문 폴더
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">별책</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">교과·영역</th>
                    <th className="py-2 px-3 font-semibold">문서명</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">고시 기준</th>
                    <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">성취기준</th>
                    <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">크기</th>
                    <th className="py-2 px-3 font-semibold text-right whitespace-nowrap">열기</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docs.map((doc) => {
                    const count = stdCountBySubject.get(doc.subject) ?? doc.standardCount ?? 0;
                    return (
                      <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-3 font-medium text-slate-500 whitespace-nowrap">
                          {doc.bookNo}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                              SUBJECT_BADGE_STYLE[doc.subject] ||
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {doc.subject}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">{doc.title}</td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {doc.noticeNo}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                          {count > 0 ? `${count}개` : '-'}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-500 whitespace-nowrap">
                          {formatBytes(doc.sizeBytes)}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {doc.driveUrl ? (
                            <a
                              href={doc.driveUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                            >
                              원문 PDF
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BookMarked className="w-4 h-4 text-teal-600" />
              3학년 교과서 모음
            </h2>
            {tbFolder?.url && (
              <a
                href={tbFolder.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
              >
                교과서 모음 폴더
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {collections.map((col) => {
              const badge = STATUS_BADGE[col.status] || STATUS_BADGE.partial;
              return (
                <div
                  key={col.subject}
                  className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-xs font-semibold rounded border ${
                          SUBJECT_BADGE_STYLE[col.subject] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {col.subject}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full border ${badge.className}`}
                      >
                        {col.status === 'complete' && <CheckCircle2 className="w-3 h-3" />}
                        {badge.label}
                      </span>
                    </div>

                    {col.driveFolderUrl && (
                      <a
                        href={col.driveFolderUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-blue-700"
                      >
                        폴더 열기
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-slate-600">{col.coverage}</p>

                  <ul className="divide-y divide-slate-100 border border-slate-100 rounded-md bg-slate-50/50">
                    {(col.items || []).map((item) => (
                      <li
                        key={item.targetId}
                        className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-800 block truncate">
                            {item.name}
                          </span>
                          <span className="text-slate-500 block truncate">{item.note}</span>
                        </div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-blue-700 hover:underline font-medium inline-flex items-center gap-0.5"
                        >
                          열기
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {missing.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              미보유 교과·학기
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {missing.map((m) => (
                <div
                  key={`${m.subject}-${m.scope}`}
                  className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/50 text-xs space-y-1"
                >
                  <div className="font-semibold text-amber-900">
                    {m.subject} · {m.scope}
                  </div>
                  <div className="text-[11px] text-amber-800/90">{m.note}</div>
                </div>
              ))}
            </div>
          </section>
        )}
        </div>
      </div>
      )}
    </div>
  );
}
