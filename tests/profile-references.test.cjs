const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createProfileReferences, readPage } = require('../services/telegram-relay/profile-references.cjs');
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
  await press('pm:library:telar-lunar');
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
  await press('pm:library:telar-lunar');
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
