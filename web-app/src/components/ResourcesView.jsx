import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, FolderOpen } from 'lucide-react';
import { listOutputFolders } from '../utils/dataStore.js';
import TextbookCurriculumView from './TextbookCurriculumView.jsx';
import ResourcesFilesView from './ResourcesFilesView.jsx';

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

  const outputSections = useMemo(() => {
    if (!outputData) return [];
    if (outputData.sections && typeof outputData.sections === 'object') {
      return [outputData.sections.sem1, outputData.sections.sem2, outputData.sections.templates].filter(Boolean);
    }
    if (Array.isArray(outputData.sections)) return outputData.sections;
    if (Array.isArray(outputData.folders)) return outputData.folders;
    return [];
  }, [outputData]);

  const rootFolder = sources?.driveFolders?.root;

  return (
    <div className="flex flex-col h-full bg-white border border-[var(--border-hairline)] rounded-xl overflow-hidden">
      <div className="no-print px-5 bg-white border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSubTab('CURRICULUM')}
            className={`py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'CURRICULUM'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            교과서 교육과정·내용
          </button>
          <button
            type="button"
            onClick={() => setSubTab('FILES')}
            className={`py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'FILES'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            원문 PDF · 드라이브
          </button>
        </div>

        {subTab === 'FILES' && rootFolder?.url && (
          <a
            href={rootFolder.url}
            target="_blank"
            rel="noreferrer"
            className="cg-press inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            드라이브 허브
            <ExternalLink className="w-3 h-3 opacity-80" />
          </a>
        )}
      </div>

      {subTab === 'CURRICULUM' ? (
        <div className="flex-1 min-h-0">
          <TextbookCurriculumView standards={standards} units={units} atoms={atoms} />
        </div>
      ) : (
        <ResourcesFilesView
          sources={sources}
          stdCountBySubject={stdCountBySubject}
          outputSections={outputSections}
          outputsLoading={outputsLoading}
          outputsError={outputsError}
          bridgeConnected={bridgeConnected}
          onLoadOutputs={loadOutputs}
          onOpenSyncDialog={onOpenSyncDialog}
        />
      )}
    </div>
  );
}
