import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { execFileSync } from 'node:child_process';
// The disposable checkout owns its .env. Preserve only unrelated tooling settings.
export function verificationEnvironment(parent = process.env) {
  const settings =
    /^(?:HOST|WEB_HOST|PORT|LOG_LEVEL|APP_DATA_DIR|AUTH_MODE|VITE_.*)$/i;
  return Object.fromEntries(
    Object.entries(parent).filter(([name]) => !settings.test(name)),
  );
}
export function copyProject(root, label = 'generated') {
  // Only project files eligible for Git may enter a retained verification copy.
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  )
    .split('\0')
    .filter(Boolean);
  const included = new Set([root]);
  for (const relative of files) {
    let current = path.join(root, relative);
    while (!included.has(current)) {
      included.add(current);
      current = path.dirname(current);
    }
  }
  const temporary = mkdtempSync(path.join(tmpdir(), 'scaffold-' + label + '-')),
    project = path.join(temporary, 'project');
  try {
    cpSync(root, project, {
      recursive: true,
      filter: (source) =>
        included.has(source) &&
        ![
          '.git',
          'node_modules',
          '.runtime',
          '.app-data',
          '.env',
          'dist',
          'coverage',
          'data',
          '.DS_Store',
        ].includes(path.basename(source)) &&
        !source.endsWith('.tsbuildinfo') &&
        !/^\.env\.(?!example$)/.test(path.basename(source)),
    });
    execFileSync('git', ['init', '-b', 'main'], {
      cwd: project,
      stdio: 'ignore',
    });
    return { temporary, project };
  } catch (error) {
    rmSync(temporary, { recursive: true, force: true });
    throw error;
  }
}
export function finalizeVerificationCopy({
  temporary,
  project,
  completed,
  stage,
  label = 'Generated verification',
  environment = process.env,
  report = console.error,
}) {
  const retain = !completed && environment.SCAFFOLD_KEEP_FAILED_VERIFY === '1';
  if (retain) {
    report(
      `${label} failed during "${stage}". Inspection copy retained: ${project}`,
    );
    return { cleaned: false, retained: true };
  }
  try {
    rmSync(temporary, { recursive: true, force: true });
    if (!completed)
      report(
        `${label} failed during "${stage}". Temporary copy removed. ` +
          'Set SCAFFOLD_KEEP_FAILED_VERIFY=1 to retain a future failure for inspection.',
      );
    return { cleaned: true, retained: false };
  } catch {
    report(`${label} could not clean its temporary copy: ${project}`);
    return { cleaned: false, retained: false };
  }
}
export async function freePorts() {
  const servers = [net.createServer(), net.createServer()];
  try {
    await Promise.all(
      servers.map(
        (s) =>
          new Promise((resolve, reject) => {
            s.once('error', reject);
            s.listen(0, '127.0.0.1', resolve);
          }),
      ),
    );
    return servers.map((s) => s.address().port);
  } finally {
    await Promise.all(servers.map((s) => new Promise((r) => s.close(r))));
  }
}
