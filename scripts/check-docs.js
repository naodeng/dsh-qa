#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT_MARKDOWN = ['README.md', 'README_EN.md', 'AGENTS.md', 'CONTRIBUTING.md', 'CHANGELOG.md'];
const VERSION_MAP = 'docs/quality-workbench/2026-09-15-version-map.md';
const USER_GUIDES = ['docs/quality-workbench/user-guide-zh-CN.md', 'docs/quality-workbench/user-guide-en.md'];
const STRICT_PACKAGE_DOCS = new Set(['README.md', 'README_EN.md', ...USER_GUIDES]);

function stripCode(content) {
  return content
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`+[^`\n]*`+/g, '');
}

function lineAt(content, index) {
  return content.slice(0, index).split('\n').length;
}

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function markdownFiles(root) {
  const files = [];
  for (const name of ROOT_MARKDOWN) {
    const file = path.join(root, name);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) files.push(file);
  }
  const walk = (directory) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (['node_modules', '.git', '.data', 'results', 'test-results', 'playwright-report'].includes(entry.name)) continue;
        walk(path.join(directory, entry.name));
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(path.join(directory, entry.name));
      }
    }
  };
  walk(path.join(root, 'docs'));
  return [...new Set(files)].sort();
}

function extractLinks(content) {
  const stripped = stripCode(content);
  const links = [];
  const add = (target, index, kind = 'link') => {
    if (!target) return;
    links.push({ target: target.trim(), line: lineAt(stripped, index), kind });
  };
  for (const match of stripped.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\)/g)) {
    add(match[1], match.index, match[0].startsWith('!') ? 'image' : 'link');
  }
  for (const match of stripped.matchAll(/^\s{0,3}\[[^\]]+\]:\s*<?([^>\s]+)>?/gm)) add(match[1], match.index, 'reference');
  for (const match of stripped.matchAll(/(?:src|href)=["']([^"']+)["']/g)) add(match[1], match.index, 'html');
  return links;
}

function headingAnchors(content) {
  const anchors = new Set();
  const stripped = stripCode(content);
  for (const match of stripped.matchAll(/<a\s+[^>]*?(?:id|name)=["']([^"']+)["']/gi)) anchors.add(match[1]);
  const counts = new Map();
  for (const match of stripped.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const label = match[1]
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/[`*_~]/g, '');
    const base = label.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');
    if (!base) continue;
    const count = counts.get(base) || 0;
    anchors.add(count ? `${base}-${count}` : base);
    counts.set(base, count + 1);
  }
  return anchors;
}

function isExternal(target) {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(target) || target.startsWith('//');
}

function lineAnchorExists(file, fragment) {
  const match = fragment.match(/^L(\d+)(?:-L?(\d+))?$/i);
  if (!match) return false;
  const start = Number(match[1]);
  const end = Number(match[2] || match[1]);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) return false;
  return end <= fs.readFileSync(file, 'utf8').split(/\r?\n/).length;
}

function inspectLink(root, file, link, anchorCache, packedFiles) {
  const { target, line } = link;
  if (!target || isExternal(target) || target === '#') return { checked: false };
  const relativeFile = path.relative(root, file).split(path.sep).join('/');
  const report = (message, extra = {}) => ({ checked: true, error: { file: relativeFile, line, target, message, ...extra } });

  let rawPath = target;
  let fragment = '';
  const hashIndex = rawPath.indexOf('#');
  if (hashIndex >= 0) {
    fragment = safeDecode(rawPath.slice(hashIndex + 1));
    rawPath = rawPath.slice(0, hashIndex);
  }
  rawPath = rawPath.split('?')[0];
  if (!rawPath) {
    if (!anchorCache.get(file).has(fragment)) return report(`锚点不存在：#${fragment}`);
    return { checked: true };
  }
  if (rawPath.startsWith('/')) return report('本地文档链接不能使用绝对路径');

  const decoded = safeDecode(rawPath);
  const resolved = path.resolve(path.dirname(file), decoded);
  const relativeResolved = path.relative(root, resolved);
  if (relativeResolved.startsWith('..') || path.isAbsolute(relativeResolved)) return report('链接指向仓库外路径');
  if (!fs.existsSync(resolved)) return report('本地文件不存在');

  if (fragment) {
    if (!fs.statSync(resolved).isFile()) return report('目录链接不能包含文档锚点');
    if (path.extname(resolved).toLowerCase() === '.md') {
      if (!anchorCache.get(resolved)) anchorCache.set(resolved, headingAnchors(fs.readFileSync(resolved, 'utf8')));
      if (!anchorCache.get(resolved).has(fragment)) return report(`锚点不存在：#${fragment}`);
    } else if (!lineAnchorExists(resolved, fragment)) {
      return report(`代码行锚点无效：#${fragment}`);
    }
  }

  if (packedFiles) {
    const relativeTarget = path.relative(root, resolved).split(path.sep).join('/');
    const included = fs.statSync(resolved).isFile() && packedFiles.has(relativeTarget);
    if (!included) {
      if (STRICT_PACKAGE_DOCS.has(relativeFile)) return report(`npm 包入口文档引用了未打包的文件：${relativeTarget}`);
      return { checked: true, repoOnly: true };
    }
  }
  return { checked: true };
}

export function validateDocumentation(root, { packedFiles } = {}) {
  const allFiles = markdownFiles(root);
  const packed = packedFiles ? new Set(packedFiles) : null;
  const files = packed
    ? allFiles.filter((file) => packed.has(path.relative(root, file).split(path.sep).join('/')))
    : allFiles;
  const anchorCache = new Map(files.map((file) => [file, headingAnchors(fs.readFileSync(file, 'utf8'))]));
  const errors = [];
  let linksChecked = 0;
  let repoOnlyLinks = 0;
  for (const file of files) {
    for (const link of extractLinks(fs.readFileSync(file, 'utf8'))) {
      const result = inspectLink(root, file, link, anchorCache, packedFiles ? new Set(packedFiles) : null);
      if (result.checked) linksChecked += 1;
      if (result.error) errors.push(result.error);
      if (result.repoOnly) repoOnlyLinks += 1;
    }
  }
  return { files: files.map((file) => path.relative(root, file).split(path.sep).join('/')), linksChecked, repoOnlyLinks, errors };
}

export function validateVersionAndBilingual(root) {
  const errors = [];
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); }
  catch { return [{ file: 'package.json', message: '无法读取版本号' }]; }
  const version = manifest.version;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
    return [{ file: 'package.json', message: '版本号格式无效' }];
  }
  const readme = (name) => {
    const file = path.join(root, name);
    if (!fs.existsSync(file)) return null;
    return fs.readFileSync(file, 'utf8');
  };
  const zh = readme('README.md');
  const en = readme('README_EN.md');
  if (!zh) errors.push({ file: 'README.md', message: '缺少中文 README' });
  if (!en) errors.push({ file: 'README_EN.md', message: '缺少 English README' });
  for (const [name, content] of [['README.md', zh], ['README_EN.md', en]]) {
    if (!content) continue;
    const badge = content.match(/version-([0-9A-Za-z.-]+)-informational/);
    if (!badge) errors.push({ file: name, line: 1, message: `缺少与 package.json 一致的版本徽标（当前版本 ${version}）` });
    else if (badge[1] !== version) errors.push({ file: name, line: 1, message: `版本徽标 ${badge[1]} 与 package.json ${version} 不一致` });
  }
  if (zh && !zh.includes('README_EN.md')) errors.push({ file: 'README.md', message: '缺少 English README 入口' });
  if (en && !en.includes('README.md')) errors.push({ file: 'README_EN.md', message: '缺少中文 README 入口' });
  if (zh && !zh.includes('user-guide-zh-CN.md')) errors.push({ file: 'README.md', message: '缺少中文使用指南入口' });
  if (en && !en.includes('user-guide-en.md')) errors.push({ file: 'README_EN.md', message: '缺少 English user guide 入口' });

  const guides = Object.fromEntries(USER_GUIDES.map((file) => [file, readme(file)]));
  if (!guides[USER_GUIDES[0]]) errors.push({ file: USER_GUIDES[0], message: '缺少中文使用指南' });
  if (!guides[USER_GUIDES[1]]) errors.push({ file: USER_GUIDES[1], message: '缺少 English user guide' });
  if (guides[USER_GUIDES[0]] && !guides[USER_GUIDES[0]].includes('user-guide-en.md')) errors.push({ file: USER_GUIDES[0], message: '缺少 English user guide 入口' });
  if (guides[USER_GUIDES[1]] && !guides[USER_GUIDES[1]].includes('user-guide-zh-CN.md')) errors.push({ file: USER_GUIDES[1], message: '缺少中文使用指南入口' });

  const map = readme(VERSION_MAP);
  if (!map) errors.push({ file: VERSION_MAP, message: '缺少当前版本路线文档' });
  else if (!map.includes(`v${version}`)) errors.push({ file: VERSION_MAP, message: `版本路线未声明当前发布基线 v${version}` });
  return errors;
}

function packedMarkdown(root) {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const cache = path.join(os.tmpdir(), 'dsh-qa-doc-check-cache');
  const output = execFileSync(npm, ['pack', '--dry-run', '--json', '--ignore-scripts', '--cache', cache], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const manifest = JSON.parse(output)[0];
  if (!manifest?.files) throw new Error('npm pack --dry-run 未返回文件清单');
  return manifest.files.map((file) => file.path);
}

function parseArgs(argv) {
  const options = { root: DEFAULT_ROOT, packageMode: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--package') options.packageMode = true;
    else if (arg === '--root') options.root = path.resolve(argv[++index] || '');
    else if (arg.startsWith('--root=')) options.root = path.resolve(arg.slice('--root='.length));
    else if (arg === '--help' || arg === '-h') console.log('Usage: node scripts/check-docs.js [--root <dir>] [--package]');
    else throw new Error(`未知参数：${arg}`);
  }
  return options;
}

function main() {
  let options;
  try { options = parseArgs(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exit(1); }
  let packedFiles;
  try {
    if (options.packageMode) packedFiles = packedMarkdown(options.root);
    const docs = validateDocumentation(options.root, { packedFiles });
    const versionErrors = options.packageMode ? [] : validateVersionAndBilingual(options.root);
    const errors = [...docs.errors, ...versionErrors];
    if (errors.length) {
      for (const error of errors) {
        const location = `${error.file}${error.line ? `:${error.line}` : ''}`;
        console.error(`✖ ${location} ${error.target ? `(${error.target}) ` : ''}${error.message}`);
      }
      console.error(`Documentation check failed: ${errors.length} issue(s)`);
      process.exit(1);
    }
    const scope = options.packageMode ? `npm package (${packedFiles.length} files, ${docs.repoOnlyLinks} repo-only link(s))` : 'repository';
    console.log(`Documentation check passed: ${docs.files.length} markdown files, ${docs.linksChecked} local links, ${scope}`);
    if (!options.packageMode) console.log('Version badge, bilingual entry points, and current version map are consistent.');
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
