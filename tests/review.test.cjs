const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { createReview } = require('../services/telegram-relay/review.cjs');
const { createEditorialBridge } = require('../services/telegram-relay/editorial-bridge.cjs');
const { createConsent, handleConsent } = require('../services/telegram-relay/conversation.cjs');

test('Review Hub conserva versiones y rechaza acciones de otro autor y botones viejos', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'review-hub-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const records = join(root, 'records');
  const drafts = join(root, 'drafts');
  const history = join(root, 'review');
  fs.mkdirSync(records);
  fs.mkdirSync(drafts);
  for (const id of ['fixture', 'other']) {
    fs.writeFileSync(join(records, id + '.json'), JSON.stringify({
      content_id: id, project_id: 'lamat', status: 'CLASSIFIED', chat_id: 1, user_id: 2,
    }));
    fs.writeFileSync(join(drafts, id + '.json'), JSON.stringify({
      drafts: [{ platform: 'base', status: 'DRAFT', text: 'Texto original 🌱\n\n#Lamat' }],
    }));
  }
  const original = fs.readFileSync(join(drafts, 'fixture.json'), 'utf8');
  const messages = [];
  let regenerated = 0;
  let fail = false;
  const list = Array.from({ length: 12 }, (_, i) => `${i + 1}. Principio ${i + 1}`).join('\n');
  const config = {
    records, drafts, history, expectedBot: 'bot_fixture', capture: { permitted: () => true }, log: () => {},
    callTelegram: async (method, payload) => {
      assert.equal(method, 'sendMessage');
      messages.push({ ...payload, message_id: messages.length + 1 });
      return messages.at(-1);
    },
    revise: async (record, text, changes, previous) => {
      regenerated++;
      assert.equal(record.project_id, 'lamat');
      if (fail) throw Error('fixture_failure');
      if (previous.length) {
        assert.deepEqual(previous, ['Numerá los 12 principios']);
        assert.equal(text, list);
        assert.equal(changes, 'Dale un cierre breve');
        return { text: text + '\n\nCierre.', generation: { provider: 'gemini' } };
      }
      assert.equal(text, 'Texto original 🌱\n\n#Lamat');
      assert.equal(changes, 'Numerá los 12 principios');
      return { text: list, generation: { provider: 'gemini' } };
    },
  };
  let review = createReview(config);
  const press = (data, user = 2) => review.press({ data, message: { chat: { id: 1 } }, from: { id: user } });
  const reply = (prompt, text) => {
    const message = { chat: { id: 1 }, from: { id: 2 }, text,
      reply_to_message: { ...prompt, from: { is_bot: true, username: 'Bot_Fixture' } } };
    assert.equal(review.isReply(message), true);
    return review.reply(message);
  };
  const read = id => JSON.parse(fs.readFileSync(join(history, id + '.json'), 'utf8'));
  await review.show('fixture', 1, 2);
  assert.deepEqual(messages.at(-1).reply_markup.inline_keyboard.flat().map(b => b.callback_data),
    ['rv:a:fixture:1', 'rv:r:fixture:1', 'rv:d:fixture:1']);
  assert.match(await press('rv:a:fixture:1', 9), /no disponible/);
  assert.match(await press('rv:e:fixture:1'), /inválida/);
  await press('rv:r:fixture:1');
  const firstPrompt = messages.at(-1);
  assert.equal(messages.length, 2, 'Regenerar no repite el borrador');
  assert.deepEqual(firstPrompt.reply_markup, { force_reply: true });
  review = createReview(config);
  assert.equal(await review.route({ chat: { id: 1 }, from: { id: 2 }, text: 'Numerá los 12 principios' }), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(regenerated, 1);
  assert.match(await press('rv:a:fixture:1'), /ya no corresponde/);
  await reply(firstPrompt, 'No debe guardarse');
  assert.equal(read('fixture').versions.length, 2);
  await press('rv:r:fixture:2');
  const regenPrompt = messages.at(-1);
  fail = true;
  await reply(regenPrompt, 'Dale un cierre breve');
  assert.equal(read('fixture').versions.length, 2);
  fail = false;
  await reply(regenPrompt, 'Dale un cierre breve');
  assert.equal(regenerated, 3);
  assert.equal(messages.at(-1).text, list + '\n\nCierre.');
  assert.equal(messages.at(-1).reply_markup.inline_keyboard[0][0].callback_data, 'rv:a:fixture:3');
  await press('rv:a:fixture:3');
  const state = read('fixture');
  assert.equal(state.status, 'APPROVED');
  assert.equal(state.decision.version, 3);
  assert.deepEqual(state.versions.map(v => v.action), ['generated', 'regenerated', 'regenerated']);
  assert.equal(fs.readFileSync(join(drafts, 'fixture.json'), 'utf8'), original);
  assert.match(await press('rv:d:fixture:3'), /ya no corresponde/);
  await press('rv:r:other:1');
  assert.equal(await review.route({ text: '/cancelar', chat: { id: 1 }, from: { id: 2 } }), true);
  assert.equal(await review.route({ text: 'Lamat: publicación nueva', chat: { id: 1 }, from: { id: 2 } }), false);
  await press('rv:d:other:1');
  assert.equal(read('other').status, 'DISCARDED');
  assert.equal(read('other').versions[0].text, 'Texto original 🌱\n\n#Lamat');
});

test('el permiso de Gemini persiste por usuario y se puede revocar', async t => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'review-consent-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const message = text => ({ text, chat: { id: 1 }, from: { id: 2 } });
  const consent = createConsent(dir);
  const controls = { consent, capture: { permitted: (chat, user) => chat === 1 && user === 2 },
    callTelegram: async () => ({ message_id: 1 }) };
  assert.equal(await handleConsent(message('/ia activar'), controls), true);
  assert.equal(createConsent(dir).get(2), true);
  assert.equal(createConsent(dir).get(3), undefined);
  await handleConsent(message('/ia desactivar'), controls);
  assert.equal(createConsent(dir).get(2), false);
});

test('la regeneración usa el perfil, el texto vigente y las instrucciones, y conserva la salida', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'review-profile-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(join(root, 'lamat.md'), '# Perfil ficticio');
  const bridge = createEditorialBridge({ profiles: root, provider: {
    name: 'gemini', async write(request) {
      assert.equal(request.profile, '# Perfil ficticio');
      assert.deepEqual(request.material, ['Solicitud original y material asociado:', 'Lamat: texto original.',
        'Transcripción:\nContexto hablado.', 'Modificación anterior:\nConservá la lista',
        'Publicación vigente:\nTítulo\n\n#Lamat', 'Cambios solicitados ahora:\nMás breve']);
      assert.match(request.system, /Sin una fuente fiable/);
      return { text: '🌱 Título\n\n#Lamat\n', model: 'fixture', tokens: {} };
    },
  }, consent: { get: id => id === 2 } });
  const record = { project_id: 'lamat', user_id: 2, capture: { materials: [
    { type: 'text', text: 'Lamat: texto original.' },
    { type: 'voice', transcription: { text: 'Contexto hablado.' } },
  ] } };
  assert.equal((await bridge.revise(record, 'Título\n\n#Lamat', 'Más breve', ['Conservá la lista'])).text, '🌱 Título\n\n#Lamat\n');
  assert.throws(() => bridge.revise({ ...record, user_id: 3 }, '', '', []), { code: 'provider_consent_required' });
});
