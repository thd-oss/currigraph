import React from 'react';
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
import SubjectDot from './ui/SubjectDot.jsx';

function formatBytes(bytes) {
  if (!bytes) return '-';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function ResourcesFilesView({
  sources,
  stdCountBySubject,
  outputSections = [],
  outputsLoading = false,
  outputsError = '',
  bridgeConnected = false,
  onLoadOutputs,
  onOpenSyncDialog,
}) {
  if (!sources) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-sm text-slate-500">
        연결된 원문·교과서 목록이 아직 없습니다.
      </div>
    );
  }

  const docs = sources.curriculumDocs || [];
  const collections = sources.textbookCollections || [];
  const missing = sources.missingTextbooks || [];
  const { curriculum: currFolder, textbooks: tbFolder, spreadsheet: spreadsheetMeta, outputs: outputsFolder } =
    sources.driveFolders || {};

  const shortcuts = [
    spreadsheetMeta?.url && { href: spreadsheetMeta.url, title: spreadsheetMeta.name || 'CurriGraph_3학년_통합DB', sub: '통합 스프레드시트 바로가기', Icon: Table2, iconClass: 'text-emerald-700' },
    outputsFolder?.url && { href: outputsFolder.url, title: outputsFolder.name || '04_수업_산출물_및_활동지', sub: '수업 산출물 폴더 바로가기', Icon: FolderOpen, iconClass: 'text-teal-700' },
  ].filter(Boolean);

  return (
    <div className="scroll-pane flex-1 overflow-y-auto p-5 bg-[var(--bg-canvas)]/50">
      <div className="max-w-7xl mx-auto w-full space-y-6">
        {shortcuts.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {shortcuts.map(({ href, title, sub, Icon, iconClass }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="p-4 rounded-xl border border-[var(--border-hairline)] bg-white hover:border-[var(--border-strong)] transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2 rounded-lg bg-[var(--bg-subtle)] shrink-0 ${iconClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{title}</div>
                    <div className="text-[11px] text-slate-500">{sub}</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>
            ))}
          </section>
        )}

        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Folder className="w-4 h-4 text-teal-600" />
              학기별 프로젝트 산출물
            </h2>
            {bridgeConnected ? (
              <button
                type="button"
                disabled={outputsLoading}
                onClick={onLoadOutputs}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-[var(--border-hairline)] rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${outputsLoading ? 'animate-spin' : ''}`} />
                새로고침
              </button>
            ) : (
              onOpenSyncDialog && (
                <button
                  type="button"
                  onClick={onOpenSyncDialog}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5 text-teal-600" />
                  드라이브 연결
                </button>
              )
            )}
          </div>

          {!bridgeConnected ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-white text-xs text-slate-500">
              연결된 드라이브가 없습니다.
            </div>
          ) : outputsLoading ? (
            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-white text-xs text-slate-500">
              산출물 목록을 불러오는 중...
            </div>
          ) : outputsError ? (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700">
              {outputsError}
            </div>
          ) : outputSections.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-white text-xs text-slate-500">
              등록된 프로젝트 산출물 폴더가 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {outputSections.map((sec) => (
                <div key={sec.label || sec.folderId} className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-white space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{sec.label}</span>
                    {sec.folderUrl && (
                      <a href={sec.folderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-[11px] font-medium text-teal-700 hover:underline">
                        폴더 <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {(sec.items || []).length === 0 ? (
                    <div className="text-[11px] text-slate-400">비어 있음</div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {sec.items.map((item) => (
                        <li key={item.id || item.url} className="py-1.5 text-xs space-y-1">
                          <a href={item.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-slate-800 hover:text-teal-800">
                            {item.kind === 'folder' ? <Folder className="w-3.5 h-3.5 text-teal-600 shrink-0" /> : <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                            <span className="truncate flex-1">{item.name}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                          </a>
                          {Array.isArray(item.children) && item.children.length > 0 && (
                            <ul className="pl-5 space-y-1">
                              {item.children.map((child) => (
                                <li key={child.id || child.url}>
                                  <a href={child.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[11px] text-slate-600 hover:text-teal-800">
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

        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-slate-500" />
              현행 2022 개정 교육과정 원문
              <span className="text-xs font-medium text-slate-400 tabular-nums">{docs.length}</span>
            </h2>
            {currFolder?.url && (
              <a href={currFolder.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline">
                원문 폴더 <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <div className="border border-[var(--border-hairline)] rounded-xl bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-500 border-b border-[var(--border-hairline)]">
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
                      <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2 px-3 font-medium text-slate-500 whitespace-nowrap">{doc.bookNo}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <SubjectDot subject={doc.subject} className="font-medium text-slate-800" />
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">{doc.title}</td>
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{doc.noticeNo}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">{count > 0 ? `${count}개` : '-'}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-500 whitespace-nowrap">{formatBytes(doc.sizeBytes)}</td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {doc.driveUrl ? (
                            <a href={doc.driveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline">
                              PDF <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : <span className="text-slate-300">-</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BookMarked className="w-4 h-4 text-teal-600" />
              3학년 교과서 모음
              <span className="text-xs font-medium text-slate-400 tabular-nums">{collections.length}</span>
            </h2>
            {tbFolder?.url && (
              <a href={tbFolder.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline">
                교과서 모음 폴더 <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {collections.map((col) => (
              <div key={col.subject} className="p-4 rounded-xl border border-[var(--border-hairline)] bg-white space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SubjectDot subject={col.subject} dotSize="w-2 h-2" className="text-sm font-bold text-slate-900" />
                    {col.status === 'complete' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" /> 완비
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        일부 보유
                      </span>
                    )}
                  </div>
                  {col.driveFolderUrl && (
                    <a href={col.driveFolderUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-teal-700">
                      폴더 <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-xs text-slate-500">{col.coverage}</p>
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {(col.items || []).map((item) => (
                    <li key={item.targetId} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800 block truncate">{item.name}</span>
                        <span className="text-slate-500 block truncate">{item.note}</span>
                      </div>
                      <a href={item.url} target="_blank" rel="noreferrer" className="shrink-0 text-teal-700 hover:underline font-medium inline-flex items-center gap-0.5">
                        열기 <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {missing.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              미보유 교과·학기
              <span className="text-xs font-medium text-amber-700 tabular-nums">{missing.length}</span>
            </h2>
            <div className="divide-y divide-amber-100 border border-amber-200 rounded-xl bg-amber-50/40 overflow-hidden">
              {missing.map((m) => (
                <div key={`${m.subject}-${m.scope}`} className="px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-amber-900">{m.subject} · {m.scope}</span>
                  <span className="text-[11px] text-amber-800/90">{m.note}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
