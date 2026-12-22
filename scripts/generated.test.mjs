import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  copyProject,
  finalizeVerificationCopy,
  verificationEnvironment,
} from './lib/generated.mjs';

const fixture = () => {
  const temporary = mkdtempSync(path.join(tmpdir(), 'scaffold-cleanup-test-'));
  const project = path.join(temporary, 'project');
  writeFileSync(project, 'inspection fixture');
  return { temporary, project };
};

test('failed generated verification removes its copy by default', () => {
  const copy = fixture();
  const reports = [];
  const result = finalizeVerificationCopy({
    ...copy,
    completed: false,
    stage: 'format check',
    environment: {},
    report: (message) => reports.push(message),
  });
  assert.deepEqual(result, { cleaned: true, retained: false });
  assert.equal(existsSync(copy.temporary), false);
  assert.match(reports[0], /format check/);
  assert.match(reports[0], /SCAFFOLD_KEEP_FAILED_VERIFY=1/);
});

test('failed generated verification is retained only by explicit opt-in', () => {
  const copy = fixture();
  const reports = [];
  try {
    const result = finalizeVerificationCopy({
      ...copy,
      completed: false,
      stage: 'runtime check',
      environment: { SCAFFOLD_KEEP_FAILED_VERIFY: '1' },
      report: (message) => reports.push(message),
    });
    assert.deepEqual(result, { cleaned: false, retained: true });
    assert.equal(existsSync(copy.temporary), true);
    assert.match(reports[0], /runtime check/);
    assert.ok(reports[0].includes(copy.project));
  } finally {
    rmSync(copy.temporary, { recursive: true, force: true });
  }
});

test('successful generated verification always removes its copy', () => {
  const copy = fixture();
  const result = finalizeVerificationCopy({
    ...copy,
    completed: true,
    stage: 'complete',
    environment: { SCAFFOLD_KEEP_FAILED_VERIFY: '1' },
    report: () => {},
  });
  assert.deepEqual(result, { cleaned: true, retained: false });
  assert.equal(existsSync(copy.temporary), false);
});

test('verification children cannot inherit live ports, data or public app config', () => {
  const parent = {
    Path: 'tools',
    APP_DATA_DIR: 'live-data',
    Port: '6000',
    VITE_PORT: '6001',
    VITE_APP_TITLE: 'private',
    HOST: 'localhost',
    WEB_HOST: 'localhost',
    LOG_LEVEL: 'error',
    AUTH_MODE: 'dev',
  };
  assert.deepEqual(verificationEnvironment(parent), { Path: 'tools' });
  assert.equal(parent.APP_DATA_DIR, 'live-data');
});

test('generated copies keep application files and exclude ignored private data', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'scaffold-input-'));
  let copy;
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: root, stdio: 'ignore' });
    for (const file of [
      '.env.local',
      'private.data',
      '.env.example',
      'index.ts',
    ])
      writeFileSync(path.join(root, file), 'fixture');
    writeFileSync(path.join(root, '.gitignore'), 'private.data\n');
    copy = copyProject(root);
    for (const file of ['.env.local', 'private.data'])
      assert.equal(existsSync(path.join(copy.project, file)), false);
    for (const file of ['.env.example', 'index.ts'])
      assert.equal(existsSync(path.join(copy.project, file)), true);
  } finally {
    if (copy) finalizeVerificationCopy({ ...copy, completed: true });
    rmSync(root, { recursive: true, force: true });
  }
});
