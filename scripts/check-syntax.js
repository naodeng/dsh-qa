#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DEFAULT_ROOTS = ['lib', 'server', 'scripts', 'public', 'test'];
const SOURCE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs']);
const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  '.git',
  'results',
  '.data',
  'test-results',
  'playwright-report',
  'coverage',
  'tmp',
]);

function collectFiles(target, found = []) {
  let stat;
  try {
    stat = fs.statSync(target);
  } catch {
    throw new Error(`路径不存在：${target}`);
  }
  if (stat.isFile()) {
    if (SOURCE_EXTENSIONS.has(path.extname(target))) found.push(path.resolve(target));
    return found;
  }
  if (!stat.isDirectory()) return found;
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
      collectFiles(path.join(target, entry.name), found);
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      found.push(path.resolve(target, entry.name));
    }
  }
  return found;
}

const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const targets = requested.length ? requested : DEFAULT_ROOTS.filter((root) => fs.existsSync(root));
let files;
try {
  files = [...new Set(targets.flatMap((target) => collectFiles(target)))].sort();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
if (!files.length) {
  console.error('没有找到可检查的 JavaScript 文件');
  process.exit(1);
}

const failures = [];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status === 0) continue;
  const relative = path.relative(process.cwd(), file) || file;
  failures.push({ file: relative, output: `${result.stderr || ''}${result.stdout || ''}`.trim() });
}

if (failures.length) {
  for (const failure of failures) console.error(`✖ ${failure.file}\n${failure.output}`);
  console.error(`Syntax check failed: ${failures.length}/${files.length} file(s)`);
  process.exit(1);
}

console.log(`Syntax check passed: ${files.length} file(s)`);
