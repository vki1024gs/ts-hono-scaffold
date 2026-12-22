import { execFileSync } from 'node:child_process';
import {
  writeFileSync,
  appendFileSync,
  existsSync,
  readFileSync,
  readdirSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPnpmSync } from './lib/pnpm.mjs';
import {
  verificationEnvironment,
  copyProject,
  finalizeVerificationCopy,
  freePorts,
} from './lib/generated.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const initialized = existsSync(path.join(root, '.scaffold/project.json'));
const [apiPort, webPort] = await freePorts();
const { temporary, project } = copyProject(root);
let completed = false,
  started = false,
  stage = 'initialize project',
  failure;
const run = (args) =>
  execFileSync(process.execPath, args, {
    cwd: project,
    env: verificationEnvironment(),
    stdio: 'inherit',
    timeout: 120000,
  });
try {
  if (initialized) {
    // A generated repository runs its own CI. Keep its application identity and code.
    stage = 'configure disposable application copy';
    writeFileSync(
      path.join(project, '.env'),
      [
        'HOST=127.0.0.1',
        'WEB_HOST=127.0.0.1',
        'PORT=' + apiPort,
        'VITE_PORT=' + webPort,
        'LOG_LEVEL=info',
        'APP_DATA_DIR=.runtime',
        '',
      ].join('\n'),
      { flag: 'wx' },
    );
  } else {
    run([
      'scripts/init.mjs',
      '--name',
      'generated-dashboard-check',
      '--scope',
      '@generated-dashboard-check',
      '--backend-port',
      String(apiPort),
      '--frontend-port',
      String(webPort),
      '--allow-occupied-ports',
    ]);
    appendFileSync(path.join(project, '.env'), '\nAPP_DATA_DIR=.runtime\n');
    const containsFiles = (directory) =>
      existsSync(directory) &&
      readdirSync(directory, { withFileTypes: true }).some(
        (entry) =>
          entry.isFile() || containsFiles(path.join(directory, entry.name)),
      );
    for (const relative of [
      '.scaffold/README.md',
      '.scaffold/CUSTOMIZATION.md',
      '.scaffold/DESIGN.md',
      '.scaffold/DEPLOYMENT.md',
      '.scaffold/FRONTEND.md',
      '.scaffold/recipes',
    ])
      if (
        existsSync(path.join(project, relative)) &&
        (relative !== '.scaffold/recipes' ||
          containsFiles(path.join(project, relative)))
      )
        throw new Error(`Scaffold guide source was not relocated: ${relative}`);
    for (const relative of [
      'docs/scaffold/README.md',
      'docs/scaffold/CUSTOMIZATION.md',
      'docs/scaffold/DESIGN.md',
      'docs/scaffold/DEPLOYMENT.md',
      'docs/scaffold/FRONTEND.md',
      'docs/scaffold/recipes/README.md',
      'docs/scaffold/recipes/ui/ItemsPage.tsx',
    ])
      if (!existsSync(path.join(project, relative)))
        throw new Error(`Generated reference missing: ${relative}`);
    if (
      !readFileSync(path.join(project, 'PROJECT_STATUS.md'), 'utf8').includes(
        'pending',
      )
    )
      throw new Error('Generated verification state is not pending');
  }
  execFileSync('git', ['add', '.'], {
    cwd: project,
    env: verificationEnvironment(),
    stdio: 'ignore',
  });
  stage = 'install locked dependencies';
  runPnpmSync(['install', '--frozen-lockfile'], {
    cwd: project,
    env: verificationEnvironment(),
    stdio: 'inherit',
  });
  stage = 'verify generated source and production artifact';
  runPnpmSync(['verify'], {
    cwd: project,
    env: verificationEnvironment(),
    stdio: 'inherit',
  });
  if (existsSync(path.join(project, '.runtime')))
    throw new Error('Verification created application data before startup');
  stage = 'start managed runtime';
  const begin = performance.now();
  run(['scripts/app.mjs', 'start']);
  started = true;
  console.log(
    'Generated managed cold start (including build): ' +
      Math.round(performance.now() - begin) +
      ' ms',
  );
  stage = 'verify managed runtime';
  run(['scripts/smoke.mjs']);
  run(['scripts/app.mjs', 'status', '--json']);
  run(['scripts/app.mjs', 'logs', '--lines', '3', '--json']);
  if (initialized) run(['scripts/app.mjs', 'stop']);
  else run(['scripts/verify-runtime.mjs']);
  started = false;
  stage = 'verify foreground runtime';
  run(['scripts/verify-foreground.mjs']);
  completed = true;
  console.log(
    (initialized ? 'Existing application copy' : 'Fresh generated project') +
      ' passed frozen install, verify, managed start, smoke and stop.',
  );
} catch (error) {
  failure = error;
} finally {
  if (started)
    try {
      run(['scripts/app.mjs', 'stop']);
    } catch {}
  const cleanup = finalizeVerificationCopy({
    temporary,
    project,
    completed,
    stage,
  });
  if (completed && !cleanup.cleaned)
    failure = new Error('GENERATED_VERIFICATION_TEMP_CLEANUP_FAILED');
}
if (failure) throw failure;
