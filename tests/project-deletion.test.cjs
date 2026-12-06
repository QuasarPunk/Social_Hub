const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createProjectStore } = require('../services/telegram-relay/profile-manager.cjs');
const { purgeProject } = require('../services/telegram-relay/project-deletion.cjs');

test('borra datos exclusivos y conserva recursos compartidos, incluso al reutilizar nombre e ID', t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-delete-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = Object.fromEntries(['records', 'incoming', 'sessions', 'draft', 'review', 'publisher',
    'conversations', 'references', 'profiles', 'managed'].map(name => [name, fs.mkdirSync(join(root, name), { recursive: true })]));
  const config = join(root, 'destinations.json');
  const write = (dir, name, data) => fs.writeFileSync(join(dirs[dir], name), JSON.stringify(data));
  const exists = (dir, name) => fs.existsSync(join(dirs[dir], name));
  const project = 'taller-luna';
  const old = 'aaaaaaaaaaaa';
  const state = token => ({ name: 'Taller Luna', token, preview: { markdown: '# Memoria ficticia', summary: 'Ficticio' } });
  const reload = projects => createProjectStore(dirs.managed, projects, dirs.profiles,
    id => purgeProject(id, { ...dirs, destinations: config, drafts: [dirs.draft, dirs.review, dirs.publisher] }));
  let projects = new Map();
  let store = reload(projects);
  assert.equal(store.activate(state(old), Date.now), project);
  write('profiles', 'taller-luna.md', 'memoria local');
  write('records', 'owned.json', { project_id: project, content_id: 'owned', media_path: '/files/incoming/shared.jpg',
    capture: { materials: [{ media_path: '/files/incoming/only.jpg' }] } });
  write('records', 'shared.json', { project_id: 'otro', content_id: 'shared', media_path: '/files/incoming/shared.jpg' });
  write('records', 'ambiguous.json', { clarification: { options: [{ project_id: project }, { project_id: 'otro' }] } });
  write('sessions', '1_1.json', { active: null, sessions: { owned: { materials: [] }, shared: { materials: [] } } });
  write('incoming', 'shared.jpg', 'shared');
  write('incoming', 'only.jpg', 'owned');
  for (const dir of ['draft', 'review', 'publisher']) write(dir, 'owned.json', { content_id: 'owned' });
  write('conversations', 'p1_1.json', { project });
  const ref = 'b'.repeat(16);
  write('references', ref + '.json', { content_id: ref, project, status: 'removed' });
  write('references', ref + '.bin', 'bytes');
  fs.writeFileSync(config, JSON.stringify([{ project_id: project, destination_id: 1 }, { project_id: 'otro', destination_id: 1 }]));
  store.erase(project, 1, store.epoch(project));
  assert.equal(store.snapshot(project), null);
  for (const dir of ['records', 'draft', 'review', 'publisher']) assert.equal(exists(dir, 'owned.json'), false);
  assert.equal(exists('incoming', 'only.jpg'), false);
  assert.equal(exists('incoming', 'shared.jpg'), true);
  assert.equal(exists('profiles', 'taller-luna.md'), false);
  assert.equal(exists('conversations', 'p1_1.json'), false);
  assert.deepEqual(fs.readdirSync(dirs.references), []);
  assert.deepEqual(JSON.parse(fs.readFileSync(config, 'utf8')), [{ project_id: 'otro', destination_id: 1 }]);
  assert.deepEqual(JSON.parse(fs.readFileSync(join(dirs.sessions, '1_1.json'), 'utf8')).sessions, { shared: { materials: [] } });
  assert.deepEqual(JSON.parse(fs.readFileSync(join(dirs.records, 'ambiguous.json'), 'utf8')).clarification.options, [{ project_id: 'otro' }]);
  projects = new Map();
  store = reload(projects);
  assert.equal(store.activate(state('cccccccccccc'), Date.now), project);
  assert.throws(() => store.erase(project, 1, old.slice(0, 10)), /project_stale/);
  assert.equal(projects.get(project).name, 'Taller Luna');
  const obsolete = 'antiguo';
  write('managed', obsolete + '.json', {
    content_id: obsolete, profile: { project_id: obsolete, name: 'Antiguo', active: false }, markdown: '# Obsoleto',
  });
  write('records', 'obsolete.json', {
    project_id: obsolete, content_id: 'obsolete', media_path: '/files/incoming/shared.jpg',
  });
  write('draft', 'obsolete.json', { content_id: 'obsolete' });
  projects = new Map();
  store = reload(projects);
  assert.equal(store.migrated, 1);
  assert.equal(store.snapshot(obsolete), null);
  assert.equal(store.occupied('Antiguo'), false);
  assert.equal(exists('records', 'obsolete.json'), false);
  assert.equal(exists('draft', 'obsolete.json'), false);
  assert.equal(exists('incoming', 'shared.jpg'), true);
  assert.equal(projects.get(project).name, 'Taller Luna');
  assert.equal(reload(new Map()).migrated, 0);
});
