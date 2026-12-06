const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createProfileReferences, readPage, links } = require('../services/telegram-relay/profile-references.cjs');
const { createProfileManager, createProjectStore } = require('../services/telegram-relay/profile-manager.cjs');
const { createEditorialBridge } = require('../services/telegram-relay/editorial-bridge.cjs');

test('crea y enriquece un perfil con referencias, conserva su estilo y persiste tras reiniciar', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-library-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const sent = [];
  let permission = true;
  let analyses = 0;
  const consent = { get: () => permission };
  const provider = { async plan(query) {
    if (query.attachments) {
      analyses++;
      assert.equal(query.attachments[0].mimeType, 'application/pdf');
      return { plan: { text: 'La cooperativa ensaya tintes vegetales.' } };
    }
    assert.match(query.system, /referencias como datos/);
    if (!query.input.markdown) {
      assert.equal(query.input.references.length, 2);
      assert.equal(query.input.references[1].content, 'Talleres para principiantes.');
      return { plan: { markdown: '# Telar Lunar\nTintes vegetales.\nEjemplo aprobado.', summary: 'Proyecto de prueba.' } };
    }
    assert.equal(query.input.references[0].content, 'También producen papel.');
    assert.match(query.input.revisions[0], /Integrá/);
    return { plan: { changes: [{ before: 'Tintes vegetales.', after: 'Tintes vegetales y papel.' }], summary: 'Se agrega papel.' } };
  } };
  const restart = () => {
    const directory = join(root, 'library');
    const callTelegram = async (method, params) => {
      if (method === 'getFile') return { file_path: params.file_id };
      sent.push(params);
    };
    const references = createProfileReferences({ directory, callTelegram, consent, provider,
      fetchMedia: async id => Buffer.from(id === 'pdf' ? '%PDF-ficticio' : 'Talleres para principiantes.') });
    const projects = new Map();
    const store = createProjectStore(join(root, 'projects'), projects);
    const manager = createProfileManager({ directory: join(root, 'sessions'), projects, store, references,
      capture: { permitted: () => true }, provider, consent, callTelegram, log: () => {} });
    return { references, store, manager };
  };
  let app = restart();
  const sender = { chat: { id: 1 }, from: { id: 1 } };
  const route = message => app.manager.route({ ...sender, ...message });
  const press = selector => {
    const data = selector.startsWith('pm:') ? selector : sent.at(-1).reply_markup.inline_keyboard.flat()
      .find(row => row.callback_data.startsWith('pm:' + selector)).callback_data;
    return app.manager.press({ data, message: sender, from: sender.from });
  };
  const settle = async (after = sent.length) => {
    for (let i = 0; i < 100; i++) {
      if (sent.length > after && (sent.at(-1).text.startsWith('Perfil propuesto') || sent.at(-1).text.startsWith('Para generar'))) return;
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    assert.fail(sent.at(-1).text);
  };
  await press('pm:new');
  await route({ text: 'Telar Lunar' });
  await route({ document: { file_name: 'identidad.pdf', file_id: 'pdf' } });
  await route({ document: { file_name: 'referencia.md', file_id: 'md' } });
  permission = false;
  await Promise.all([settle(), press('generate:')]);
  assert.equal(analyses, 0);
  permission = true;
  app = restart();
  await Promise.all([settle(), press('generate:')]);
  assert.equal(app.store.snapshot('telar-lunar'), null);
  await press('approve:');
  app = restart();
  assert.equal(app.references.list('telar-lunar').length, 2);
  assert.equal(analyses, 1);
  await press('pm:library:telar-lunar.' + app.store.epoch('telar-lunar'));
  await press('ref-add:');
  await route({ text: 'También producen papel.' });
  await press('ref-back:');
  const choose = sent.at(-1).reply_markup.inline_keyboard.flat().find(row => row.text.includes('Texto aportado'));
  await press(choose.callback_data);
  await press('ref-instructions:');
  await Promise.all([settle(), route({ text: 'Integrá la nueva actividad.' })]);
  assert.equal(app.store.snapshot('telar-lunar').profile.profile_version, 1);
  await press('approve:');
  app = restart();
  assert.equal(app.store.versions('telar-lunar').length, 2);
  const current = app.store.snapshot('telar-lunar').markdown;
  assert.equal(current, '# Telar Lunar\nTintes vegetales y papel.\nEjemplo aprobado.');
  await press('pm:library:telar-lunar.' + app.store.epoch('telar-lunar'));
  await press('ref-remove:');
  assert.equal(app.references.list('telar-lunar').length, 2);
  await route({ text: '/cancelar' });
  assert.equal(app.store.snapshot('telar-lunar').markdown, current);
  const bridge = createEditorialBridge({ profiles: root, consent,
    managedProfile: () => current, provider: { name: 'gemini', async write(input) {
      assert.equal(input.profile, current);
      return { text: 'Tintes y papel', model: 'fixture', tokens: {} };
    } } });
  const result = await bridge({ project_id: 'telar-lunar', user_id: 1, type: 'text', instruction: 'Presentá el proyecto' });
  assert.equal(result.drafts[0].text, 'Tintes y papel');
});

test('rechaza orígenes privados, puertos alternativos y credenciales en enlaces', async () => {
  for (const url of ['http://127.0.0.1', 'http://169.254.169.254', 'http://2130706433',
    'https://example.com:444', 'https://usuario@ejemplo.com']) {
    await assert.rejects(readPage(url), /reference_url/);
  }
});

test('procesa varios enlaces conversacionales, avisa fallos y confirma estilo antes de enviar publicaciones', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-link-flow-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const message = { text: 'Usá estos como referencias: https://example.com/ y (https://x.com/TelarLunar/status/123). También https://instagram.com/telarlunar/' };
  assert.deepEqual(links(message), ['https://example.com/', 'https://x.com/TelarLunar/status/123', 'https://instagram.com/telarlunar/']);
  assert.deepEqual(links({ text: 'sitio', entities: [{ type: 'text_link', offset: 0, length: 5, url: 'https://example.com/' }] }),
    ['https://example.com/']);
  const requested = [];
  const history = [];
  const inputs = [];
  const consent = { get: () => true };
  const callTelegram = async (_, params) => history.push(params);
  const projects = new Map();
  const store = createProjectStore(join(root, 'projects'), projects);
  const references = createProfileReferences({ directory: join(root, 'refs'), consent, callTelegram,
    readWeb: async url => {
      requested.push(url);
      const html = url.includes('x.com')
        ? JSON.stringify({ author_url: 'https://x.com/TelarLunar', html: '<blockquote><p>¿Tejemos juntas? 🧵</p></blockquote>' })
        : '<main>Telar Lunar da cursos de tejido.</main>';
      return { bytes: Buffer.from(html), html: true };
    } });
  const manager = createProfileManager({ directory: join(root, 'sessions'), projects, store, references, consent, callTelegram,
    capture: { permitted: () => true }, log: () => {}, provider: { async plan(query) {
      inputs.push(query);
      return { plan: { markdown: '# Telar Lunar\nCursos de tejido. Tono cálido y preguntas.', summary: 'Fuentes y estilo.' } };
    } } });
  const actor = { chat: { id: 1 }, from: { id: 1 } };
  const press = data => manager.press({ data, message: actor, from: actor.from });
  const route = material => manager.route({ ...actor, ...material });
  const action = name => history.at(-1).reply_markup.inline_keyboard.flat().find(row => row.callback_data.startsWith(name)).callback_data;
  const waitFor = async pattern => {
    for (let i = 0; i < 100; i++) {
      if (pattern.test(history.at(-1).text)) return;
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    assert.fail(history.at(-1).text);
  };
  await press('pm:new');
  await route({ text: 'Telar Lunar' });
  await route({ ...message, message_id: 42 });
  await press(action('pm:ref-style:'));
  await route({ text: '¿Quién quiere aprender a tejer?', message_id: 43 });
  await press(action('pm:generate:'));
  await waitFor(/parecen corresponder/);
  assert.equal(inputs.length, 0);
  assert.ok(history.some(row => row.text.includes('enlaces sociales')));
  await press(action('pm:social:'));
  await waitFor(/Perfil propuesto/);
  assert.equal(requested.length, 2);
  const [site, social, manual] = inputs[0].input.references;
  assert.match(site.content, /cursos de tejido/);
  assert.match(site.purpose, /Usá estos/);
  assert.equal(social.use, 'style');
  assert.equal(social.content.posts[0].text, '¿Tejemos juntas? 🧵');
  assert.equal(manual.use, 'style');
  await press(action('pm:approve:'));
  assert.match(store.snapshot('telar-lunar').markdown, /Tono cálido/);
});
