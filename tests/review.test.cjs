const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { createReview } = require('../services/telegram-relay/review.cjs');
const { createEditorialBridge } = require('../services/telegram-relay/editorial-bridge.cjs');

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
  const config = {
    records, drafts, history, expectedBot: 'bot_fixture', capture: { permitted: () => true }, log: () => {},
    callTelegram: async (method, payload) => {
      assert.equal(method, 'sendMessage');
      messages.push({ ...payload, message_id: messages.length + 1 });
      return messages.at(-1);
    },
    revise: async (record, text, changes) => {
      regenerated++;
      assert.equal(record.project_id, 'lamat');
      assert.equal(text, 'Texto editado\n\n#Lamat');
      assert.equal(changes, 'Dale un cierre breve');
      if (fail) throw Error('fixture_failure');
      return { text: 'Texto nuevo 🌿', generation: { provider: 'gemini' } };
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
    ['rv:a:fixture:1', 'rv:e:fixture:1', 'rv:r:fixture:1', 'rv:d:fixture:1']);
  assert.match(await press('rv:a:fixture:1', 9), /no disponible/);
  await press('rv:e:fixture:1');
  const editPrompt = messages.at(-1);
  assert.equal(messages.at(-2).text, 'Texto original 🌱\n\n#Lamat');
  assert.deepEqual(editPrompt.reply_markup, { force_reply: true });
  review = createReview(config);
  await reply(editPrompt, 'Texto editado\n\n#Lamat');
  assert.equal(regenerated, 0);
  assert.match(await press('rv:a:fixture:1'), /ya no corresponde/);
  await reply(editPrompt, 'No debe guardarse');
  assert.equal(read('fixture').versions.length, 2);
  await press('rv:r:fixture:2');
  const regenPrompt = messages.at(-1);
  fail = true;
  await reply(regenPrompt, 'Dale un cierre breve');
  assert.equal(read('fixture').versions.length, 2);
  fail = false;
  await reply(regenPrompt, 'Dale un cierre breve');
  assert.equal(regenerated, 2);
  assert.equal(messages.at(-1).text, 'Texto nuevo 🌿');
  assert.equal(messages.at(-1).reply_markup.inline_keyboard[0][0].callback_data, 'rv:a:fixture:3');
  await press('rv:a:fixture:3');
  const state = read('fixture');
  assert.equal(state.status, 'APPROVED');
  assert.equal(state.decision.version, 3);
  assert.deepEqual(state.versions.map(v => v.action), ['generated', 'edited', 'regenerated']);
  assert.equal(fs.readFileSync(join(drafts, 'fixture.json'), 'utf8'), original);
  assert.match(await press('rv:d:fixture:3'), /ya no corresponde/);
  await press('rv:d:other:1');
  assert.equal(read('other').status, 'DISCARDED');
  assert.equal(read('other').versions[0].text, 'Texto original 🌱\n\n#Lamat');
});

test('la regeneración usa el perfil, el texto vigente y las instrucciones, y conserva la salida', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'review-profile-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(join(root, 'lamat.md'), '# Perfil ficticio');
  const bridge = createEditorialBridge({ profiles: root, provider: {
    name: 'gemini', async write(request) {
      assert.equal(request.profile, '# Perfil ficticio');
      assert.deepEqual(request.material, ['Publicación vigente:\nTítulo\n\n#Lamat', 'Instrucciones de cambio:\nMás breve']);
      return { text: '🌱 Título\n\n#Lamat\n', model: 'fixture', tokens: {} };
    },
  } });
  assert.equal((await bridge.revise({ project_id: 'lamat' }, 'Título\n\n#Lamat', 'Más breve')).text, '🌱 Título\n\n#Lamat\n');
});
