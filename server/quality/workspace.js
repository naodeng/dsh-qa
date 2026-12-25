import { execFileSync } from 'node:child_process';

export function currentWorkspaceCommit(project) {
  if (!project?.workspacePath) return null;
  try {
    const commit = execFileSync('git', ['-C', project.workspacePath, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return /^[0-9a-f]{40}$/.test(commit) ? commit : null;
  } catch {
    return null;
  }
}
