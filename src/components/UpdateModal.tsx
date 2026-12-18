import React, { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileDiff,
  FolderSync,
  RefreshCw,
  Settings2,
  Smartphone,
  X,
} from 'lucide-react';

const DEFAULT_REPO = 'marx010203/Behind-US';
const MOBILE_ACK_COMMIT_KEY = 'behind_us_mobile_commit';

export interface DeltaDiff {
  hasUpdate: boolean;
  added: { path: string; size: number; sha256: string }[];
  modified: { path: string; size: number; sha256: string }[];
  deleted: string[];
  unchangedCount: number;
  downloadBytes: number;
  skippedBytes: number;
  remoteVersion: string;
  remoteCommit: string;
  builtAt: string;
}

export interface UpdaterProgress {
  currentIndex: number;
  totalFiles: number;
  currentFile: string;
  downloadedBytes: number;
  totalBytes: number;
}

export interface OrbitUpdaterBridge {
  isDesktop: boolean;
  getInfo: () => Promise<{
    repo: string;
    branch: string;
    version: string;
    commit: string;
    fileCount: number;
    bundleDir: string;
  }>;
  setRepo: (repo: string) => Promise<{ repo: string; branch: string }>;
  checkForUpdates: () => Promise<DeltaDiff>;
  applyUpdates: () => Promise<{ ok: boolean; updatedFiles: number; commit: string }>;
  reloadGame: () => Promise<boolean>;
  onProgress: (cb: (p: UpdaterProgress) => void) => () => void;
}

declare global {
  interface Window {
    orbitUpdater?: OrbitUpdaterBridge;
  }
}

interface UpdateModalProps {
  initialDiff?: DeltaDiff | null;
  onClose: () => void;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function checkRemoteDeltaForMobileOrWeb(
  repoInput?: string
): Promise<DeltaDiff> {
  const targetRepo =
    (repoInput || localStorage.getItem('orbit_updater_repo') || DEFAULT_REPO).trim() ||
    DEFAULT_REPO;

  let ref = 'updates';
  try {
    const shaRes = await fetch(
      `https://api.github.com/repos/${targetRepo}/commits/updates?t=${Date.now()}`,
      {
        headers: { Accept: 'application/vnd.github.sha' },
        cache: 'no-store',
      }
    );
    if (shaRes.ok) {
      const sha = (await shaRes.text()).trim();
      if (/^[0-9a-f]{40}$/i.test(sha)) {
        ref = sha;
      }
    }
  } catch {
    // fallback to updates branch ref
  }

  const res = await fetch(
    `https://raw.githubusercontent.com/${targetRepo}/${ref}/update-manifest.json?t=${Date.now()}`,
    { cache: 'no-store' }
  );
  if (!res.ok) {
    throw new Error(
      `No published update manifest found yet for ${targetRepo}.`
    );
  }

  const remote = await res.json();
  const remoteList = Object.entries(remote.files || {}).map(([p, v]) => {
    const item = v as { size: number; sha256: string };
    return { path: p, size: item.size, sha256: item.sha256 };
  });

  const installedCommit =
    typeof __BUILD_COMMIT__ !== 'undefined' && __BUILD_COMMIT__ !== 'local'
      ? __BUILD_COMMIT__
      : localStorage.getItem(MOBILE_ACK_COMMIT_KEY) || '';

  const remoteCommit = String(remote.commit || '');
  const hasUpdate = Boolean(
    remoteCommit &&
      remoteCommit !== 'local' &&
      installedCommit &&
      remoteCommit !== installedCommit
  );

  if (!installedCommit && remoteCommit) {
    try {
      localStorage.setItem(MOBILE_ACK_COMMIT_KEY, remoteCommit);
    } catch {
      // ignore storage errors
    }
  }

  return {
    hasUpdate,
    added: [],
    modified: hasUpdate ? remoteList : [],
    deleted: [],
    unchangedCount: hasUpdate ? 0 : remoteList.length,
    downloadBytes: remote.totalBytes || 0,
    skippedBytes: hasUpdate ? 0 : remote.totalBytes || 0,
    remoteVersion: remote.version || '1.0',
    remoteCommit,
    builtAt: remote.builtAt || '',
  };
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  initialDiff = null,
  onClose,
}) => {
  const bridge = window.orbitUpdater;
  const isDesktop = Boolean(bridge?.isDesktop);
  const isNativeMobile = Capacitor.isNativePlatform();

  const [repo, setRepo] = useState(DEFAULT_REPO);
  const [showSource, setShowSource] = useState(false);
  const [info, setInfo] = useState<{
    version: string;
    commit: string;
    fileCount: number;
  } | null>(null);
  const [diff, setDiff] = useState<DeltaDiff | null>(initialDiff);
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [appliedOk, setAppliedOk] = useState(false);
  const [progress, setProgress] = useState<UpdaterProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runCheck = useCallback(
    async (overrideRepo?: string) => {
      setError(null);
      setAppliedOk(false);
      setChecking(true);
      try {
        const targetRepo = (overrideRepo ?? repo).trim() || DEFAULT_REPO;
        if (bridge) {
          if (overrideRepo) {
            await bridge.setRepo(targetRepo);
          }
          const result = await bridge.checkForUpdates();
          setDiff(result);
        } else {
          const result = await checkRemoteDeltaForMobileOrWeb(targetRepo);
          setDiff(result);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to check updates. Check your internet connection.'
        );
      } finally {
        setChecking(false);
      }
    },
    [bridge, repo]
  );

  useEffect(() => {
    if (bridge) {
      bridge.getInfo().then((res) => {
        const activeRepo = res.repo || DEFAULT_REPO;
        setRepo(activeRepo);
        setInfo({
          version: res.version,
          commit: res.commit,
          fileCount: res.fileCount,
        });
        if (!initialDiff) {
          runCheck(activeRepo);
        }
      });
      return bridge.onProgress((p) => setProgress(p));
    } else {
      const saved = localStorage.getItem('orbit_updater_repo') || DEFAULT_REPO;
      setRepo(saved);
      if (!initialDiff) {
        runCheck(saved);
      }
    }
  }, [bridge, initialDiff, runCheck]);

  const handleApply = async () => {
    if (!bridge) return;
    setError(null);
    setApplying(true);
    try {
      await bridge.applyUpdates();
      setAppliedOk(true);
      const refreshed = await bridge.getInfo();
      setInfo({
        version: refreshed.version,
        commit: refreshed.commit,
        fileCount: refreshed.fileCount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply update');
    } finally {
      setApplying(false);
    }
  };

  const changedFiles = diff ? [...diff.added, ...diff.modified] : [];
  const activeRepoSlug = (repo || DEFAULT_REPO).trim() || DEFAULT_REPO;
  const apkDownloadUrl = `https://github.com/${activeRepoSlug}/releases/download/latest-exe/Behind-US-Android.apk`;
  const releasesPageUrl = `https://github.com/${activeRepoSlug}/releases/tag/latest-exe`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-700/90 bg-[#070c16] shadow-2xl">
        <div className="h-0.5 w-full bg-gradient-to-r from-rose-500 via-cyan-400 to-transparent" />
        <div className="p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2.5">
              {isDesktop ? (
                <FolderSync className="h-5 w-5 text-cyan-400" />
              ) : (
                <Smartphone className="h-5 w-5 text-cyan-400" />
              )}
              <div>
                <h2 className="font-display text-lg font-bold text-slate-100">
                  Behind US Updates
                </h2>
                <p className="text-xs text-slate-400">
                  {isDesktop
                    ? `Installed v${info?.version ?? '1.0'} (${info?.commit ?? 'bundled'}) · ${info?.fileCount ?? 0} files`
                    : `Installed Version ${typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0'} (${typeof __BUILD_COMMIT__ !== 'undefined' ? __BUILD_COMMIT__ : 'v1.0'})`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSource((s) => !s)}
                title="Repository Settings"
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
              >
                <Settings2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {showSource && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Update Source (auto-configured)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={repo}
                    onChange={(e) => setRepo(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem('orbit_updater_repo', repo.trim());
                      runCheck(repo.trim());
                    }}
                    className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
                  >
                    Save & Check
                  </button>
                </div>
              </div>
            )}

            {checking && (
              <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-900/90 px-4 py-3 text-xs text-slate-300">
                <RefreshCw className="h-4 w-4 animate-spin text-cyan-400" />
                <span>Checking GitHub for Behind US updates...</span>
              </div>
            )}

            {error && !checking && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-3">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => runCheck()}
                  className="shrink-0 rounded-md bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30"
                >
                  Retry
                </button>
              </div>
            )}

            {diff && !checking && !appliedOk && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-3 space-y-2.5">
                {!diff.hasUpdate ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span>
                          Up to date ({diff.unchangedCount} files verified ·{' '}
                          {diff.remoteCommit || 'v1.0'})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => runCheck()}
                        className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                      >
                        Refresh
                      </button>
                    </div>

                    {!isDesktop && (
                      <a
                        href={apkDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
                      >
                        <Download className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Re-download Android APK (v{diff.remoteVersion})</span>
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                        <FileDiff className="h-4 w-4" />
                        {changedFiles.length} updated file
                        {changedFiles.length === 1 ? '' : 's'} (
                        {formatBytes(diff.downloadBytes)})
                      </span>
                      <span className="text-slate-400">
                        {diff.remoteCommit ? `Build ${diff.remoteCommit}` : `v${diff.remoteVersion}`}
                      </span>
                    </div>

                    {changedFiles.length > 0 && (
                      <div className="max-h-32 overflow-y-auto thin-scroll rounded border border-slate-800 bg-slate-950/70 p-2 space-y-1">
                        {changedFiles.map((f) => (
                          <div
                            key={f.path}
                            className="flex items-center justify-between text-[11px] font-mono-num text-slate-300"
                          >
                            <span className="truncate pr-2">{f.path}</span>
                            <span className="shrink-0 text-slate-500">
                              {formatBytes(f.size)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {isDesktop ? (
                      <button
                        type="button"
                        disabled={applying}
                        onClick={handleApply}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                      >
                        <Download className="h-4 w-4" />
                        <span>
                          {applying
                            ? 'Downloading Changed Files...'
                            : `Update Now (${formatBytes(diff.downloadBytes)})`}
                        </span>
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <a
                          href={apkDownloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          <Download className="h-4 w-4" />
                          <span>Download Latest APK Update</span>
                        </a>
                        <div className="flex gap-2">
                          <a
                            href={releasesPageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Open Releases</span>
                          </a>
                          {!isNativeMobile && (
                            <button
                              type="button"
                              onClick={() => window.location.reload()}
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Reload Web</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {applying && progress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span className="truncate pr-2">{progress.currentFile}</span>
                  <span className="font-mono-num shrink-0">
                    {progress.currentIndex}/{progress.totalFiles}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-150"
                    style={{
                      width: `${
                        progress.totalFiles > 0
                          ? Math.round(
                              (progress.currentIndex / progress.totalFiles) * 100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {appliedOk && isDesktop && (
              <div className="rounded-lg border border-emerald-500/50 bg-emerald-950/40 p-3 text-center space-y-2.5">
                <div className="text-xs font-semibold text-emerald-300">
                  Updated files installed! Only modified files were downloaded.
                </div>
                <button
                  type="button"
                  onClick={() => bridge?.reloadGame()}
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Reload Game Now
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
