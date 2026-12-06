const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { loadProjects, classifyRecord } = require('../services/telegram-relay/editorial.cjs');
const { createProfileManager, createProjectStore } = require('../services/telegram-relay/profile-manager.cjs');
const { createEditorialBridge } = require('../services/telegram-relay/editorial-bridge.cjs');
const { createEditorialEngine } = require('../services/telegram-relay/editorial-drafts.cjs');
const { createPublisher } = require('../services/telegram-relay/publisher.cjs');
const { telegramCaller } = require('../services/telegram-relay/server.cjs');

test('el relay envía Markdown como documento multipart y conserva los bytes', async () => {
  const markdown = '# Título ñ 🌱\n\n**Texto**\n';
  const form = new FormData();
  form.set('chat_id', '1234');
  form.set('document', new Blob([markdown]), 'Perfil.md');
  const telegram = telegramCaller('10000:fixture', async (url, options) => {
    assert.match(url, /\/sendDocument$/);
    const request = new Request(url, options);
    assert.match(request.headers.get('content-type'), /^multipart\/form-data; boundary=/);
    const fields = await request.formData();
    assert.equal(fields.get('chat_id'), '1234');
    assert.equal(fields.get('document').name, 'Perfil.md');
    assert.deepEqual(Buffer.from(await fields.get('document').arrayBuffer()), Buffer.from(markdown));
    return Response.json({ ok: true, result: { message_id: 42 } });
  });
  assert.equal((await telegram('sendDocument', form)).message_id, 42);
});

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
      consent: { get: () => permission }, capture: { permitted: (chat, user) => chat === user && [1, 2].includes(user) },
      callTelegram: async (_, message) => messages.push(message),
    }) };
  };
  let { manager } = restart();
  const msg = text => ({ text, chat: { id: 1 }, from: { id: 1 } });
  const route = text => manager.route(msg(text));
  const press = (data, id = 1) => manager.press({ data, message: { chat: { id } }, from: { id } });
  const key = prefix => messages.at(-1).reply_markup.inline_keyboard.flat()
    .find(button => button.callback_data.startsWith('pm:' + prefix)).callback_data;
  const tick = () => new Promise(resolve => setImmediate(resolve));
  assert.equal(await route('/start'), true);
  assert.match(messages.at(-1).text, /Bienvenido/);
  await press(key('list:'));
  const names = messages.at(-1).reply_markup.inline_keyboard.flat().map(b => b.text);
  for (const name of ['Ecoaldea Lamat', 'QuasarPunk', 'Bitácora']) assert.ok(names.includes(name));
  await press(key('view:lamat'));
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
  const proposed = key('download-preview:');
  assert.match(await press(proposed, 2), /venció/);
  await press(proposed);
  assert.equal(await messages.at(-1).get('document').text(), '# Perfil de prueba 2');
  assert.equal(messages.at(-1).get('document').name, 'Taller-de-Papel-perfil-editorial-SocialHub.md');
  assert.equal(inputs.length, 2);
  projects = loadProjects(catalog);
  ({ manager } = restart());
  await press(final);
  assert.match(messages.at(-1).text, /proyecto está listo/);
  await press('pm:consult:taller-de-papel.' + storeEpoch());
  const approved = key('download:');
  assert.match(await press(approved, 2), /no disponible/);
  await press(approved);
  assert.equal(await messages.at(-1).get('document').text(), '# Perfil de prueba 2');
  function storeEpoch() { return restart().store.epoch('taller-de-papel'); }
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

test('edición y recuperación de versión mantienen el ID y el historial hasta la eliminación confirmada', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-project-lifecycle-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const catalog = join(__dirname, '..', 'projects');
  const records = join(root, 'records');
  const drafts = join(root, 'drafts');
  fs.mkdirSync(records);
  fs.mkdirSync(drafts);
  let projects = loadProjects(catalog);
  fs.writeFileSync(join(root, 'lamat.md'), '# Perfil ficticio original\n\nEjemplo que se conserva.');
  const dir = join(root, 'managed');
  let store = createProjectStore(dir, projects, root);
  const version = projects.get('lamat').profile_version;
  const inputs = [];
  const messages = [];
  let sent = 0;
  const callTelegram = async (_, payload) => {
    if (payload.chat_id < 0) sent++;
    else messages.push(payload);
    return { message_id: 12 };
  };
  const manager = createProfileManager({
    directory: join(root, 'wizard'), projects, store, capture: { permitted: () => true },
    consent: { get: () => true }, callTelegram, log: () => {},
    provider: { async plan(request) {
      inputs.push(request.input);
      assert.match(request.system, /únicamente los cambios/);
      assert.equal(request.input.markdown, '# Perfil ficticio original\n\nEjemplo que se conserva.');
      if (inputs.length === 1) return { plan: {
        name: 'Jardín Ficticio', aliases: ['Jardín Ficticio', 'Jardín de papel'],
        changes: [{ before: '# Perfil ficticio original', after: '# Jardín Ficticio' }], summary: 'Nuevo nombre y alias.',
      } };
      assert.equal(request.input.previous.name, 'Jardín Ficticio');
      return { plan: { changes: [{ before: 'Ejemplo que se conserva.', after: 'Ejemplo que se conserva.\n\nPreferir textos breves.' }], summary: 'Estilo breve.' } };
    } },
  });
  const actor = { chat: { id: 1 }, from: { id: 1 } };
  const press = data => manager.press({ data, message: actor, from: actor.from });
  const route = text => manager.route({ ...actor, text });
  const key = prefix => messages.at(-1).reply_markup.inline_keyboard.flat()
    .find(b => b.callback_data.startsWith('pm:' + prefix)).callback_data;
  const tick = () => new Promise(resolve => setImmediate(resolve));
  await press('pm:consult:lamat.base');
  assert.match(messages.at(-1).text, /Ejemplo que se conserva/);
  await press('pm:edit:lamat.base');
  await route('Renombrá y agregá un alias');
  await tick();
  const stale = key('approve:');
  await press(key('revise:'));
  await route('Preferí textos breves');
  await tick();
  assert.equal(projects.get('lamat').name, 'Ecoaldea Lamat');
  assert.match(await press(stale), /venció/);
  const proposal = key('download-preview:');
  const approval = key('approve:');
  await press(proposal);
  const file = messages.at(-1).get('document');
  assert.equal(file.name, 'Jardín-Ficticio-perfil-editorial-SocialHub.md');
  assert.equal(await file.text(), '# Jardín Ficticio\n\nEjemplo que se conserva.\n\nPreferir textos breves.');
  assert.equal(store.snapshot('lamat').markdown, '# Perfil ficticio original\n\nEjemplo que se conserva.');
  await press(approval);
  assert.equal(projects.get('lamat').name, 'Jardín Ficticio');
  const record = classifyRecord({ content_id: 'fixture', instruction: 'Jardín de papel: consigna ficticia', type: 'text', user_id: 1 }, projects);
  assert.equal(record.project_id, 'lamat');
  assert.equal(record.profile_version, version + 1);
  fs.writeFileSync(join(records, 'fixture.json'), JSON.stringify(record));
  const bridge = createEditorialBridge({ profiles: root, consent: { get: () => true }, isDeleted: store.isDeleted,
    managedProfile: (id, v) => store.versions(id).find(item => item.profile.profile_version === v)?.markdown,
    provider: { name: 'gemini', async write({ profile }) {
      assert.match(profile, /Preferir textos breves/);
      assert.match(profile, /Ejemplo que se conserva/);
      return { text: 'Borrador ficticio', model: 'fixture', tokens: {} };
    } },
  });
  const engine = createEditorialEngine({ records, drafts, bridge, isDeleted: store.isDeleted });
  assert.equal((await engine.request('fixture')).profile_version, version + 1);
  await press('pm:edit:lamat.base');
  await route('/cancelar');
  assert.equal(store.get('lamat').profile.profile_version, version + 1);
  const config = join(root, 'destinations.json');
  fs.writeFileSync(config, JSON.stringify([{ id: 'fixture', project_id: 'lamat', platform: 'telegram',
    mode: 'automatic', active: true, name: 'Ficticio', destination_id: -1001 }]));
  const publisher = createPublisher({ directory: join(root, 'publisher'), config, isDeleted: store.isDeleted,
    callTelegram, approved: () => ({ record, version: { number: 1, text: 'Borrador ficticio' } }) });
  await publisher.open('fixture', 1, 1);
  await press('pm:version:lamat:' + version + '.base');
  await press(key('recover:'));
  await press(key('approve:'));
  assert.equal(store.versions('lamat').length, 3);
  await press('pm:delete:lamat.base');
  assert.equal(projects.has('lamat'), true);
  await press(key('delete-ok:'));
  assert.equal(projects.has('lamat'), false);
  assert.equal(classifyRecord({ instruction: 'Jardín Ficticio: solicitud' }, projects).status, 'PENDING_CLASSIFICATION');
  await assert.rejects(engine.request('fixture'), { code: 'project_deleted' });
  assert.match(await publisher.press({ data: 'pub:p:fixture:1', message: actor, from: actor.from }), /disponible/);
  assert.equal(sent, 0);
  assert.match(await press('pm:edit:lamat.base'), /venció/);
  projects = loadProjects(catalog);
  store = createProjectStore(dir, projects, root);
  assert.equal(projects.has('lamat'), false);
  assert.equal(store.versions('lamat').length, 0);
});
