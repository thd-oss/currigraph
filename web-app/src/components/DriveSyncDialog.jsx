import React, { useEffect, useState, useRef } from 'react';
import {
  X, ExternalLink, Cloud, HardDrive, Database, Eye, EyeOff,
  MoreHorizontal, Download, Upload, Unlink, ChevronDown, ChevronUp,
} from 'lucide-react';

const STATUS_META = {
  bridge: { label: '연결됨', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: Cloud },
  'local-api': { label: '로컬 개발', className: 'bg-slate-100 text-slate-700 border-slate-300', Icon: HardDrive },
  snapshot: { label: '정적 스냅샷', className: 'bg-amber-50 text-amber-800 border-amber-200', Icon: Database },
  'snapshot-override': { label: '정적 스냅샷', className: 'bg-amber-50 text-amber-800 border-amber-200', Icon: Database },
};

export default function DriveSyncDialog({
  open, onClose, sources, syncStatus, syncSource = 'snapshot',
  onSaveBridgeConfig, onDisconnectBridge, onPullFromSheets, onPushToSheets,
}) {
  const [scriptUrl, setScriptUrl] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') (menuOpen ? setMenuOpen(false) : onClose?.());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, menuOpen, onClose]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  if (!open) return null;

  const isConnected = syncSource === 'bridge';
  const statusInfo = STATUS_META[syncSource] || STATUS_META.snapshot;
  const StatusIcon = statusInfo.Icon;
  const sheetUrl = sources?.driveFolders?.spreadsheet?.url;
  const outputsUrl = sources?.driveFolders?.outputs?.url;

  const runAction = async (fn, arg) => {
    if (!fn) return;
    setErrorText('');
    setBusy(true);
    try {
      await fn(arg);
    } catch (err) {
      setErrorText(err?.message || '작업을 완료하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!scriptUrl.trim() || !token.trim()) {
      setErrorText('웹 앱 URL과 비밀 토큰을 모두 입력하세요.');
      return;
    }
    await runAction(onSaveBridgeConfig, { scriptUrl: scriptUrl.trim(), token: token.trim() });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="드라이브 및 시트 연결">
      <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <header className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-900">드라이브 · 시트 연결</h2>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border ${statusInfo.className}`}>
              <StatusIcon className="w-3 h-3" />
              {statusInfo.label}
            </span>
          </div>
          <button type="button" onClick={onClose} aria-label="연결 창 닫기" className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4 overflow-y-auto">
          {(sheetUrl || outputsUrl || syncStatus) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium">{syncStatus}</span>
              <div className="flex flex-wrap items-center gap-2">
                {sheetUrl && (
                  <a href={sheetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100">
                    통합 스프레드시트 열기 <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {outputsUrl && (
                  <a href={outputsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200">
                    산출물 폴더 열기 <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Apps Script 웹 앱 URL
              <input
                type="url"
                value={scriptUrl}
                onChange={(e) => setScriptUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="mt-1 w-full px-3 py-2 text-xs font-normal bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-700">
              비밀 토큰
              <div className="relative mt-1">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="발급받은 토큰 입력"
                  className="w-full pl-3 pr-9 py-2 text-xs font-normal bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? '토큰 숨기기' : '토큰 보기'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </label>

            {errorText && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{errorText}</div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="동기화 추가 작업"
                  aria-expanded={menuOpen}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  <MoreHorizontal className="w-4 h-4" /> 동기화 작업
                </button>
                {menuOpen && (
                  <div className="absolute left-0 bottom-full mb-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-10 text-xs">
                    <button type="button" disabled={busy || !isConnected} onClick={() => { setMenuOpen(false); runAction(onPullFromSheets); }} className="w-full px-3 py-2 flex items-center gap-2 text-left text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
                      <Download className="w-3.5 h-3.5 text-slate-500" /> 시트에서 불러오기
                    </button>
                    <button type="button" disabled={busy || !isConnected} onClick={() => { setMenuOpen(false); runAction(onPushToSheets); }} className="w-full px-3 py-2 flex items-center gap-2 text-left text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-slate-500" /> 시트에 저장
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button type="button" disabled={busy || !isConnected} onClick={() => { setMenuOpen(false); runAction(onDisconnectBridge); }} className="w-full px-3 py-2 flex items-center gap-2 text-left text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer">
                      <Unlink className="w-3.5 h-3.5" /> 연결 해제
                    </button>
                  </div>
                )}
              </div>
              <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-50">
                {busy ? '확인 중...' : '연결 테스트 및 저장'}
              </button>
            </div>
          </form>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button type="button" onClick={() => setGuideOpen((v) => !v)} className="w-full px-3.5 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
              <span>1회 배포 안내</span>
              {guideOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
            </button>
            {guideOpen && (
              <ol className="px-4 py-3 text-xs text-slate-700 space-y-2 list-decimal list-inside bg-white leading-relaxed">
                <li>통합 스프레드시트의 확장 프로그램에서 Apps Script를 열고 Code.gs를 붙여넣습니다.</li>
                <li>시트 메뉴에서 비밀 토큰을 생성한 뒤 웹 앱으로 배포합니다. (실행: 나, 액세스: 모든 사용자)</li>
                <li>발급된 웹 앱 URL과 비밀 토큰을 위 입력란에 붙여넣고 저장합니다.</li>
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
