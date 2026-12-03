const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { loadProjects, classifyRecord } = require('../services/telegram-relay/editorial.cjs');
const { createProfileManager, createProjectStore } = require('../services/telegram-relay/profile-manager.cjs');
const { createEditorialBridge } = require('../services/telegram-relay/editorial-bridge.cjs');

test('menú, creación y regeneración conservan el contexto y activan el proyecto recién al aprobar', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-profile-manager-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const catalog = join(__dirname, '..', 'projects');
  let projects = loadProjects(catalog);
  const stored = join(root, 'projects');
  const messages = [];
  const inputs = [];
  let permission = true;
  const provider = { name: 'gemini', async plan(request) {
    inputs.push(request.input);
    return { plan: { markdown: '# Perfil de prueba ' + inputs.length, summary: 'Resumen ficticio' } };
  } };
  const restart = () => {
    const store = createProjectStore(stored, projects);
    return { store, manager: createProfileManager({
      directory: join(root, 'sessions'), projects, store, provider, log: () => {},
      consent: { get: () => permission }, capture: { permitted: (chat, user) => chat === 1 && user === 1 },
      callTelegram: async (_, message) => messages.push(message),
    }) };
  };
  let { manager } = restart();
  const msg = text => ({ text, chat: { id: 1 }, from: { id: 1 } });
  const route = text => manager.route(msg(text));
  const press = data => manager.press({ data, message: msg(''), from: { id: 1 } });
  const key = prefix => messages.at(-1).reply_markup.inline_keyboard.flat()
    .find(button => button.callback_data.startsWith('pm:' + prefix)).callback_data;
  const tick = () => new Promise(resolve => setImmediate(resolve));
  assert.equal(await route('/start'), true);
  assert.match(messages.at(-1).text, /Bienvenido/);
  await press(key('list:'));
  const names = messages.at(-1).reply_markup.inline_keyboard.flat().map(b => b.text);
  for (const name of ['Ecoaldea Lamat', 'QuasarPunk', 'Bitácora']) assert.ok(names.includes(name));
  await press('pm:view:lamat');
  assert.match(messages.at(-1).text, /Ecoaldea Lamat/);
  await press('pm:new');
  await route('Ecoaldea Lamat');
  assert.match(messages.at(-1).text, /todavía no esté/);
  await route('Taller de Papel: divulgamos encuadernación a principiantes');
  permission = false;
  await press(key('generate:'));
  await tick();
  assert.equal(inputs.length, 0);
  permission = true;
  await press(key('generate:'));
  await tick();
  const old = key('approve:');
  assert.equal(projects.has('taller-de-papel'), false);
  await press(key('revise:'));
  await route('Preferí un tono cálido');
  await tick();
  assert.equal(inputs[1].context, inputs[0].context);
  assert.deepEqual(inputs[1].revisions, ['Preferí un tono cálido']);
  assert.equal(inputs[1].previous, '# Perfil de prueba 1');
  assert.match(await press(old), /venció/);
  const final = key('approve:');
  projects = loadProjects(catalog);
  ({ manager } = restart());
  await press(final);
  assert.match(messages.at(-1).text, /proyecto está listo/);
  const record = classifyRecord({ instruction: 'Taller de Papel: publicá sobre pliegues', user_id: 1 }, projects);
  assert.equal(record.project_id, 'taller-de-papel');
  assert.equal(record.status, 'CLASSIFIED');
  projects = loadProjects(catalog);
  const { store } = restart();
  assert.equal(projects.get(record.project_id).name, 'Taller de Papel');
  assert.deepEqual(store.get(record.project_id).original.revisions, ['Preferí un tono cálido']);
  const bridge = createEditorialBridge({ profiles: root, consent: { get: () => true },
    managedProfile: id => store.get(id)?.markdown,
    provider: { name: 'gemini', async write(input) {
      assert.equal(input.profile, '# Perfil de prueba 2');
      return { text: 'Publicación ficticia', model: 'fixture', tokens: {} };
    } } });
  assert.equal((await bridge({ ...record, type: 'text' })).drafts[0].text, 'Publicación ficticia');
  await press('pm:new');
  await route('Proyecto cancelado');
  await route('/cancelar');
  assert.match(messages.at(-1).text, /Bienvenido/);
  assert.equal(await route('Lamat: una idea nueva'), false);
  assert.equal(projects.has('proyecto-cancelado'), false);
});
