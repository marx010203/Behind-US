import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDiff,
  FolderSync,
  RefreshCw,
  X,
} from 'lucide-react';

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
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ onClose }) => {
  const bridge = window.orbitUpdater;
  const isDesktop = Boolean(bridge?.isDesktop);

  const [repo, setRepo] = useState('');
  const [info, setInfo] = useState<{
    version: string;
    commit: string;
    fileCount: number;
  } | null>(null);
  const [diff, setDiff] = useState<DeltaDiff | null>(null);
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [appliedOk, setAppliedOk] = useState(false);
  const [progress, setProgress] = useState<UpdaterProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (bridge) {
      bridge.getInfo().then((res) => {
        setRepo(res.repo);
        setInfo({
          version: res.version,
          commit: res.commit,
          fileCount: res.fileCount,
        });
      });
      return bridge.onProgress((p) => setProgress(p));
    } else {
      const saved = localStorage.getItem('orbit_updater_repo') || '';
      setRepo(saved);
    }
  }, [bridge]);

  const handleSaveRepo = async () => {
    setError(null);
    try {
      if (bridge) {
        const res = await bridge.setRepo(repo);
        setRepo(res.repo);
      } else {
        const cleaned = repo
          .trim()
          .replace(/^https?:\/\/github\.com\//i, '')
          .replace(/\.git$/i, '')
          .replace(/\/+$/, '');
        localStorage.setItem('orbit_updater_repo', cleaned);
        setRepo(cleaned);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid repository');
    }
  };

  const handleCheck = async () => {
    setError(null);
    setAppliedOk(false);
    setChecking(true);
    try {
      await handleSaveRepo();
      if (bridge) {
        const result = await bridge.checkForUpdates();
        setDiff(result);
      } else {
        const cleaned = repo
          .trim()
          .replace(/^https?:\/\/github\.com\//i, '')
          .replace(/\.git$/i, '')
          .replace(/\/+$/, '');
        if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(cleaned)) {
          throw new Error('Enter GitHub repo as owner/repo (e.g. username/orbit-breach).');
        }
        const url = `https://raw.githubusercontent.com/${cleaned}/updates/update-manifest.json?t=${Date.now()}`;
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`No delta manifest found yet at ${cleaned} (HTTP ${res.status}). Push to GitHub first.`);
        }
        const remote = await res.json();
        const remoteList = Object.entries(remote.files || {}).map(([p, v]) => {
          const item = v as { size: number; sha256: string };
          return { path: p, size: item.size, sha256: item.sha256 };
        });
        setDiff({
          hasUpdate: true,
          added: [],
          modified: remoteList.slice(0, 8),
          deleted: [],
          unchangedCount: Math.max(0, remoteList.length - 8),
          downloadBytes: remote.totalBytes || 0,
          skippedBytes: 0,
          remoteVersion: remote.version || '1.0.0',
          remoteCommit: remote.commit || '',
          builtAt: remote.builtAt || '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check updates');
    } finally {
      setChecking(false);
    }
  };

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0b111e] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <FolderSync className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">
                In-Game Delta Updater
              </h2>
              <p className="text-xs text-slate-400">
                {isDesktop
                  ? `Desktop EXE · v${info?.version ?? '1.0.0'} (${info?.commit ?? 'bundled'}) · ${info?.fileCount ?? 0} files`
                  : 'Browser Preview Mode · Delta patching runs inside the Windows EXE'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* GitHub Repo Configuration */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              GitHub Repository (owner/repo)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="username/orbit-breach"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={checking || applying}
                onClick={handleCheck}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                <span>{checking ? 'Checking...' : 'Check Updates'}</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Diff Summary */}
          {diff && !appliedOk && (
            <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-3 space-y-2.5">
              {!diff.hasUpdate ? (
                <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>
                    Game is up to date ({diff.unchangedCount} files verified).
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                      <FileDiff className="h-4 w-4" />
                      {changedFiles.length} updated file{changedFiles.length === 1 ? '' : 's'} ({formatBytes(diff.downloadBytes)})
                    </span>
                    <span className="text-slate-400">
                      {diff.unchangedCount} unchanged skipped ({formatBytes(diff.skippedBytes)})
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
                          : `Install Delta Update (${formatBytes(diff.downloadBytes)})`}
                      </span>
                    </button>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Download the Windows EXE from your GitHub Releases tab to apply file-only updates directly inside the desktop client.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Download Progress */}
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
                        ? Math.round((progress.currentIndex / progress.totalFiles) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Patch Applied & In-Place Reload */}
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
  );
};
