import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const nmPath = path.join(rootDir, 'node_modules');
const nmNosyncPath = path.join(rootDir, 'node_modules.nosync');
const legacyNextPath = path.join(rootDir, '.next');

const mode = process.argv[2] || 'postinstall';
const isMac = process.platform === 'darwin';

function lstatSafe(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch {
    return null;
  }
}

function statSafe(targetPath) {
  try {
    return fs.statSync(targetPath);
  } catch {
    return null;
  }
}

function hasIcloudPlaceholders(dirPath, maxDepth = 3, depth = 0) {
  if (depth > maxDepth) return false;
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (entry.name.endsWith('.icloud')) return true;
    if (
      entry.isDirectory() &&
      entry.name !== 'node_modules' &&
      entry.name !== 'node_modules.nosync' &&
      entry.name !== '.git' &&
      entry.name !== '.next.nosync'
    ) {
      if (hasIcloudPlaceholders(path.join(dirPath, entry.name), maxDepth, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

function pinAndDownloadSourceFilesOnMac() {
  try {
    spawnSync('xattr', ['-w', 'com.apple.fileprovider.pinned#P', '1', path.join(rootDir, 'src')], {
      stdio: 'ignore',
    });
  } catch {
    // negeer indien xattr niet ondersteund wordt
  }

  if (hasIcloudPlaceholders(path.join(rootDir, 'src'))) {
    console.log('[macOS iCloud] Bronbestanden downloaden vanuit iCloud Drive...');
    spawnSync('brctl', ['download', path.join(rootDir, 'src')], { stdio: 'inherit' });
  }
}

function unwrapNosyncBeforeInstall() {
  if (!isMac) return;
  const nmStat = lstatSafe(nmPath);
  const nosyncStat = lstatSafe(nmNosyncPath);

  if (nmStat?.isSymbolicLink() && nosyncStat?.isDirectory()) {
    fs.unlinkSync(nmPath);
    fs.renameSync(nmNosyncPath, nmPath);
  }
}

function wrapNodeModulesAsNosync() {
  if (!isMac) return;
  pinAndDownloadSourceFilesOnMac();

  // Verwijder eventuele oude .next map (we gebruiken .next.nosync)
  if (lstatSafe(legacyNextPath)) {
    fs.rmSync(legacyNextPath, { recursive: true, force: true });
  }

  const nmStat = lstatSafe(nmPath);
  const nosyncStat = lstatSafe(nmNosyncPath);

  if (nmStat && !nmStat.isSymbolicLink() && nmStat.isDirectory()) {
    if (nosyncStat) {
      fs.rmSync(nmNosyncPath, { recursive: true, force: true });
    }
    fs.renameSync(nmPath, nmNosyncPath);
    fs.symlinkSync('./node_modules.nosync', nmPath, 'dir');
    console.log(
      '[macOS iCloud] node_modules beschermd tegen iCloud via node_modules.nosync'
    );
  } else if (!nmStat && nosyncStat?.isDirectory()) {
    fs.symlinkSync('./node_modules.nosync', nmPath, 'dir');
  }
}

function isMacNodeModulesHealthy() {
  const testFile = path.join(
    nmPath,
    'next',
    'dist',
    'esm',
    'client',
    'components',
    'router-reducer',
    'router-reducer-types.js'
  );
  const st = statSafe(testFile);
  if (!st || st.size === 0) return false;

  const archPkg =
    process.arch === 'arm64' ? 'swc-darwin-arm64' : 'swc-darwin-x64';
  const swcDir = path.join(nmPath, '@next', archPkg);
  if (!statSafe(swcDir)) return false;

  return true;
}

if (mode === 'preinstall') {
  unwrapNosyncBeforeInstall();
} else if (mode === 'postinstall') {
  wrapNodeModulesAsNosync();
} else if (mode === 'prepare-dev') {
  if (isMac) {
    wrapNodeModulesAsNosync();
    if (!isMacNodeModulesHealthy()) {
      console.log(
        '[macOS iCloud] Beschadigde of niet-macOS node_modules gedetecteerd (bijv. door iCloud Drive). Schone installatie wordt nu uitgevoerd...'
      );
      fs.rmSync(nmPath, { recursive: true, force: true });
      fs.rmSync(nmNosyncPath, { recursive: true, force: true });
      const res = spawnSync('npm', ['install'], {
        cwd: rootDir,
        stdio: 'inherit',
        shell: true,
      });
      if (res.status !== 0) {
        process.exit(res.status || 1);
      }
      wrapNodeModulesAsNosync();
    }
  }
}
