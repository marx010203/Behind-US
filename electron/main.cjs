const { app, BrowserWindow, ipcMain } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const https = require('https');

const REPO_REGEX = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;

let mainWindow = null;
let cachedRemoteManifest = null;
let cachedDiff = null;
let cachedRef = 'updates';

function getBundleDir() {
  return path.join(app.getPath('userData'), 'active-bundle');
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'updater-config.json');
}

function getLocalManifestPath() {
  return path.join(app.getPath('userData'), 'local-manifest.json');
}

function getBundledDistDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'bundled-dist');
  }
  return path.resolve(__dirname, '..', 'dist');
}

function readDefaults() {
  try {
    const defPath = path.join(__dirname, 'updater-defaults.json');
    if (fs.existsSync(defPath)) {
      const parsed = JSON.parse(fs.readFileSync(defPath, 'utf8'));
      return {
        repo: parsed.repo || 'marx010203/Behind-US',
        branch: parsed.branch || 'updates',
      };
    }
  } catch {
    // ignore
  }
  return { repo: 'marx010203/Behind-US', branch: 'updates' };
}

function readConfig() {
  const defaults = readDefaults();
  try {
    const cfgPath = getConfigPath();
    if (fs.existsSync(cfgPath)) {
      const saved = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return {
        repo: saved.repo || defaults.repo || '',
        branch: saved.branch || defaults.branch || 'updates',
      };
    }
  } catch {
    // ignore
  }
  return defaults;
}

function writeConfig(cfg) {
  fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
  fs.writeFileSync(getConfigPath(), JSON.stringify(cfg, null, 2));
}

function safeResolveInDir(baseDir, relPath) {
  if (!relPath || typeof relPath !== 'string' || path.isAbsolute(relPath)) {
    throw new Error(`Invalid relative path: ${relPath}`);
  }
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized.includes('..') || normalized.startsWith('/')) {
    throw new Error(`Unsafe path traversal blocked: ${relPath}`);
  }
  const baseResolved = path.resolve(baseDir);
  const targetResolved = path.resolve(baseResolved, normalized);
  if (!targetResolved.startsWith(baseResolved + path.sep)) {
    throw new Error(`Resolved path escaped bundle directory: ${relPath}`);
  }
  return targetResolved;
}

function computeDirectoryManifest(dir, version = '1.0.0', commit = 'bundled') {
  const files = {};
  if (!fs.existsSync(dir)) {
    return { version, commit, files };
  }

  function walk(current) {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const rel = path.relative(dir, full).split(path.sep).join('/');
        const buf = fs.readFileSync(full);
        const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
        files[rel] = { sha256, size: buf.length };
      }
    }
  }

  walk(dir);
  return { version, commit, builtAt: new Date().toISOString(), files };
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

function ensureActiveBundleSeeded() {
  const bundleDir = getBundleDir();
  const indexHtml = path.join(bundleDir, 'index.html');
  const bundledDist = getBundledDistDir();

  if (!fs.existsSync(indexHtml) && fs.existsSync(bundledDist)) {
    copyDirRecursive(bundledDist, bundleDir);
    const localManifest = computeDirectoryManifest(bundleDir, app.getVersion(), 'bundled');
    fs.writeFileSync(getLocalManifestPath(), JSON.stringify(localManifest, null, 2));
  }
}

function getLocalManifest() {
  const manifestPath = getLocalManifestPath();
  if (fs.existsSync(manifestPath)) {
    try {
      return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch {
      // recompute below
    }
  }
  const computed = computeDirectoryManifest(getBundleDir(), app.getVersion(), 'local');
  fs.writeFileSync(manifestPath, JSON.stringify(computed, null, 2));
  return computed;
}

function fetchBuffer(url, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    if (!url.startsWith('https://')) {
      reject(new Error('Only HTTPS update URLs are allowed.'));
      return;
    }
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'OrbitBreach-DeltaUpdater/1.0',
          'Cache-Control': 'no-cache, no-store',
          ...extraHeaders,
        },
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          resolve(fetchBuffer(res.headers.location, extraHeaders));
          return;
        }
        if (res.statusCode !== 200) {
          const err = new Error(`HTTP ${res.statusCode} fetching ${url}`);
          err.statusCode = res.statusCode;
          reject(err);
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      }
    );
    req.on('error', reject);
    req.setTimeout(20000, () => {
      req.destroy(new Error(`Timeout fetching ${url}`));
    });
  });
}

async function resolveBranchRef(repo, branch) {
  try {
    const buf = await fetchBuffer(
      `https://api.github.com/repos/${repo}/commits/${branch}?t=${Date.now()}`,
      { Accept: 'application/vnd.github.sha' }
    );
    const sha = buf.toString('utf8').trim();
    if (/^[0-9a-f]{40}$/i.test(sha)) {
      return sha;
    }
  } catch {
    // Fallback to branch name if GitHub API is rate-limited
  }
  return branch;
}

function verifyBufferHash(relPath, buf, expectedSha256) {
  const rawHash = crypto.createHash('sha256').update(buf).digest('hex');
  if (rawHash === expectedSha256) {
    return buf;
  }

  // Fallback for text files whose line endings (LF vs CRLF) were normalized by Git on Windows
  if (/\.(html|js|mjs|cjs|css|json|svg|txt|xml)$/i.test(relPath)) {
    const text = buf.toString('utf8');
    const lfBuf = Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8');
    if (crypto.createHash('sha256').update(lfBuf).digest('hex') === expectedSha256) {
      return lfBuf;
    }
    const crlfBuf = Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'utf8');
    if (crypto.createHash('sha256').update(crlfBuf).digest('hex') === expectedSha256) {
      return crlfBuf;
    }
  }
  return null;
}

async function fetchLatestManifestState(cfg) {
  const ref = await resolveBranchRef(cfg.repo, cfg.branch);
  const baseUrl = `https://raw.githubusercontent.com/${cfg.repo}/${ref}`;
  const manifestBuf = await fetchBuffer(`${baseUrl}/update-manifest.json?t=${Date.now()}`);
  const remoteManifest = JSON.parse(manifestBuf.toString('utf8'));
  const localManifest = getLocalManifest();
  const diff = computeDelta(localManifest, remoteManifest);

  cachedRef = ref;
  cachedRemoteManifest = remoteManifest;
  cachedDiff = diff;
  return { ref, remoteManifest, diff };
}

function computeDelta(localManifest, remoteManifest) {
  const localFiles = localManifest.files || {};
  const remoteFiles = remoteManifest.files || {};

  const added = [];
  const modified = [];
  const unchanged = [];
  const deleted = [];

  for (const [relPath, info] of Object.entries(remoteFiles)) {
    safeResolveInDir(getBundleDir(), relPath);
    const local = localFiles[relPath];
    if (!local) {
      added.push({ path: relPath, size: info.size, sha256: info.sha256 });
    } else if (local.sha256 !== info.sha256) {
      modified.push({ path: relPath, size: info.size, sha256: info.sha256 });
    } else {
      unchanged.push({ path: relPath, size: info.size });
    }
  }

  for (const relPath of Object.keys(localFiles)) {
    if (!remoteFiles[relPath]) {
      deleted.push(relPath);
    }
  }

  const downloadBytes = [...added, ...modified].reduce((acc, f) => acc + (f.size || 0), 0);
  const skippedBytes = unchanged.reduce((acc, f) => acc + (f.size || 0), 0);

  return {
    hasUpdate: added.length > 0 || modified.length > 0 || deleted.length > 0,
    added,
    modified,
    deleted,
    unchangedCount: unchanged.length,
    downloadBytes,
    skippedBytes,
    remoteVersion: remoteManifest.version || '1.0.0',
    remoteCommit: remoteManifest.commit || '',
    builtAt: remoteManifest.builtAt || '',
  };
}

function sendProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:progress', payload);
  }
}

function createWindow() {
  ensureActiveBundleSeeded();

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 820,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#04070e',
    autoHideMenuBar: true,
    title: 'Behind US',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const activeIndex = path.join(getBundleDir(), 'index.html');
  mainWindow.loadFile(activeIndex);
}

app.whenReady().then(() => {
  ipcMain.handle('updater:getInfo', () => {
    const cfg = readConfig();
    const local = getLocalManifest();
    return {
      repo: cfg.repo,
      branch: cfg.branch,
      version: local.version,
      commit: local.commit,
      fileCount: Object.keys(local.files || {}).length,
      bundleDir: getBundleDir(),
    };
  });

  ipcMain.handle('updater:setRepo', (_event, repoInput) => {
    const cleaned = String(repoInput || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    if (cleaned && !REPO_REGEX.test(cleaned)) {
      throw new Error('Use owner/repo format, e.g. username/orbit-breach');
    }
    const cfg = readConfig();
    cfg.repo = cleaned;
    writeConfig(cfg);
    cachedRemoteManifest = null;
    cachedDiff = null;
    return cfg;
  });

  ipcMain.handle('updater:check', async () => {
    const cfg = readConfig();
    if (!cfg.repo || !REPO_REGEX.test(cfg.repo)) {
      throw new Error('Set your GitHub repository (owner/repo) first.');
    }

    const { diff } = await fetchLatestManifestState(cfg);
    return diff;
  });

  ipcMain.handle('updater:apply', async () => {
    const cfg = readConfig();
    if (!cfg.repo || !REPO_REGEX.test(cfg.repo)) {
      throw new Error('GitHub repository not configured.');
    }

    const downloadAndStage = async (attempt) => {
      // Always refresh manifest before applying so hashed Vite asset names are never stale
      const { ref, remoteManifest, diff } = await fetchLatestManifestState(cfg);
      const toDownload = [...diff.added, ...diff.modified];
      const totalFiles = toDownload.length;
      const bundleDir = getBundleDir();
      const stagingDir = path.join(app.getPath('userData'), 'update-staging');

      fs.rmSync(stagingDir, { recursive: true, force: true });
      fs.mkdirSync(stagingDir, { recursive: true });

      const baseUrl = `https://raw.githubusercontent.com/${cfg.repo}/${ref}/files`;
      let downloadedBytes = 0;

      for (let i = 0; i < toDownload.length; i++) {
        const item = toDownload[i];
        const fileUrl = `${baseUrl}/${item.path}`;
        sendProgress({
          currentIndex: i + 1,
          totalFiles,
          currentFile: item.path,
          downloadedBytes,
          totalBytes: diff.downloadBytes,
        });

        let buf;
        try {
          buf = await fetchBuffer(fileUrl);
        } catch (err) {
          if (err && err.statusCode === 404 && attempt === 0) {
            return downloadAndStage(1);
          }
          throw err;
        }

        let verifiedBuf = verifyBufferHash(item.path, buf, item.sha256);
        if (!verifiedBuf) {
          if (attempt === 0) {
            return downloadAndStage(1);
          }
          throw new Error(`Checksum mismatch for ${item.path}`);
        }

        const stageDest = safeResolveInDir(stagingDir, item.path);
        fs.mkdirSync(path.dirname(stageDest), { recursive: true });
        fs.writeFileSync(stageDest, verifiedBuf);
        downloadedBytes += verifiedBuf.length;
      }

      // Apply staged updated files atomically into active bundle
      for (const item of toDownload) {
        const srcFile = safeResolveInDir(stagingDir, item.path);
        const destFile = safeResolveInDir(bundleDir, item.path);
        fs.mkdirSync(path.dirname(destFile), { recursive: true });
        fs.copyFileSync(srcFile, destFile);
      }

      // Remove deleted files
      for (const delPath of diff.deleted) {
        const target = safeResolveInDir(bundleDir, delPath);
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }

      fs.rmSync(stagingDir, { recursive: true, force: true });

      // Save updated local manifest
      fs.writeFileSync(
        getLocalManifestPath(),
        JSON.stringify(remoteManifest, null, 2)
      );

      sendProgress({
        currentIndex: totalFiles,
        totalFiles,
        currentFile: 'Done',
        downloadedBytes: diff.downloadBytes,
        totalBytes: diff.downloadBytes,
      });

      const appliedCommit = remoteManifest.commit;
      cachedRemoteManifest = null;
      cachedDiff = null;

      return { ok: true, updatedFiles: totalFiles, commit: appliedCommit };
    };

    return downloadAndStage(0);
  });

  ipcMain.handle('updater:reload', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(path.join(getBundleDir(), 'index.html'));
    }
    return true;
  });

  ipcMain.handle('app:quit', () => {
    app.quit();
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
