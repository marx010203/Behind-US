import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'dist-delta');
const outFilesDir = path.join(outDir, 'files');

if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ directory not found. Run "npm run build" first.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outFilesDir, { recursive: true });

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const files = {};
let totalBytes = 0;

function walk(currentDir) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile()) {
      const relPath = path.relative(distDir, fullPath).split(path.sep).join('/');
      const buf = fs.readFileSync(fullPath);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      files[relPath] = {
        sha256,
        size: buf.length,
      };
      totalBytes += buf.length;

      const destPath = path.join(outFilesDir, relPath);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(fullPath, destPath);
    }
  }
}

walk(distDir);

const manifest = {
  appName: 'Orbit Breach',
  version: process.env.BUILD_VERSION || pkg.version || '1.0.0',
  commit: process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : 'local',
  builtAt: new Date().toISOString(),
  totalBytes,
  fileCount: Object.keys(files).length,
  files,
};

fs.writeFileSync(
  path.join(outDir, 'update-manifest.json'),
  JSON.stringify(manifest, null, 2)
);

// Prevent Windows CI git autocrlf from altering JS/HTML/CSS bytes & breaking SHA-256
fs.writeFileSync(path.join(outDir, '.gitattributes'), '* -text\n');
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

console.log(
  `Generated delta manifest (${manifest.fileCount} files, ${(totalBytes / 1024).toFixed(1)} KB) at dist-delta/update-manifest.json`
);

