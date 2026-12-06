const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { createPublisher, telegramParts } = require('../services/telegram-relay/publisher.cjs');
const { createReview } = require('../services/telegram-relay/review.cjs');
const { telegramCaller } = require('../services/telegram-relay/server.cjs');

const text = '🌱 Título\n\nTexto aprobado\n#Lamat';
const keys = message => message.reply_markup.inline_keyboard.flat().map(item => item.callback_data);

function setup(t, publish, copy = text) {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-publisher-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const history = join(root, 'history');
  const records = join(root, 'records');
  const drafts = join(root, 'drafts');
  const directory = join(root, 'publisher');
  const config = join(root, 'destinations.json');
  fs.mkdirSync(records);
  fs.mkdirSync(drafts);
  fs.writeFileSync(join(records, 'fixture.json'), JSON.stringify({
    content_id: 'fixture', project_id: 'lamat', status: 'CLASSIFIED', chat_id: 1, user_id: 2,
    capture: { materials: [
      { type: 'photo', telegram_media: { file_id: 'fixture-photo-1' } },
      { type: 'voice', telegram_media: { file_id: 'fixture-voice' } },
      { type: 'photo', telegram_media: { file_id: 'fixture-photo-2' } },
    ] },
  }));
  fs.writeFileSync(join(drafts, 'fixture.json'), JSON.stringify({
    drafts: [{ platform: 'base', status: 'DRAFT', text: copy }],
  }));
  fs.writeFileSync(config, JSON.stringify([-1001, -1002, -1003].map((destination_id, i) => ({
    id: 'test-' + i, name: 'Prueba ' + i, project_id: 'lamat', platform: 'telegram',
    mode: 'automatic', active: i < 2, destination_id,
  }))));
  const ui = [];
  const delivered = [];
  const callTelegram = async (method, payload) => {
    if (payload.chat_id === 1) {
      ui.push(payload);
      return { message_id: ui.length };
    }
    delivered.push({ method, payload });
    return publish(method, payload);
  };
  let publisher;
  const review = createReview({ records, drafts, history, capture: { permitted: () => true },
    callTelegram, openPublisher: (...args) => publisher.open(...args), log: () => {},
    revise: () => assert.fail('Una edición manual no debe llamar a Gemini') });
  const restart = () => { publisher = createPublisher({ directory, config, approved: review.approved, callTelegram }); };
  restart();
  const query = (data, id = 2) => ({ data, from: { id }, message: { chat: { id: 1 }, message_id: 42 } });
  return { delivered, ui, review, restart,
    reviewButton: (data, user) => review.press(query(data, user)),
    approve: () => review.press(query('rv:a:fixture:1')),
    press: (data, user) => publisher.press(query(data, user)),
    saved: () => JSON.parse(fs.readFileSync(join(directory, 'fixture.json'), 'utf8')),
  };
}

test('edición manual literal, sucesiva y cancelable distribuye la versión aprobada con sus fotos', async t => {
  const f = setup(t, method => method === 'sendMediaGroup' ? [{ message_id: 34 }, { message_id: 35 }] : { message_id: 36 });
  const route = copy => f.review.route({ text: copy, chat: { id: 1 }, from: { id: 2 } });
  await f.reviewButton('rv:e:fixture:1');
  assert.deepEqual(f.ui.at(-1).reply_markup.inline_keyboard[0][0].copy_text, { text });
  assert.equal(f.ui.at(-1).reply_markup.inline_keyboard[0][0].callback_data, undefined);
  const first = '  🌱 Título\n\n' + 'Este texto conserva los espacios. '.repeat(10) + '\nhttps://example.org/\n#Lamat  ';
  assert.equal(await route('x'.repeat(4097)), true);
  assert.match(f.ui.at(-1).text, /4096/);
  assert.equal(await route(first), true);
  assert.equal(f.ui.at(-1).text, first);
  assert.match(await f.reviewButton('rv:a:fixture:1'), /ya no corresponde/);
  assert.match(await f.reviewButton('rv:e:fixture:2', 9), /no disponible/);
  await f.reviewButton('rv:e:fixture:2');
  assert.deepEqual(f.ui.at(-1).reply_markup, { force_reply: true });
  assert.equal(await route('/menu'), false);
  assert.equal(await route('/cancelar'), true);
  assert.equal(await route('Una solicitud distinta'), false);
  await f.reviewButton('rv:e:fixture:2');
  const final = first + '\n\nÚltima línea 👩‍🌾';
  await route(final);
  assert.match(await f.reviewButton('rv:a:fixture:2'), /ya no corresponde/);
  assert.equal(f.delivered.length, 0);
  await f.reviewButton('rv:a:fixture:3');
  const approved = f.review.approved('fixture', 1, 2);
  assert.equal(approved.version.action, 'manual');
  assert.equal(approved.version.author_user_id, 2);
  assert.equal(approved.version.text, final);
  await f.press('pub:t:fixture:1:0');
  await f.press('pub:f:fixture:1');
  await f.press('pub:p:fixture:1');
  await new Promise(resolve => setImmediate(resolve));
  const album = f.delivered[0].payload.media;
  assert.deepEqual(album.map(item => item.media), ['fixture-photo-1', 'fixture-photo-2']);
  assert.equal(album[0].caption, final);
});

test('selección múltiple, cancelación, aprobación exacta y deduplicación tras reinicio', async t => {
  const f = setup(t, () => ({ message_id: 34 }));
  await f.approve();
  assert.equal(f.delivered.length, 0);
  assert.deepEqual(keys(f.ui.at(-1)), ['pub:t:fixture:1:0', 'pub:t:fixture:1:1', 'pub:f:fixture:1', 'pub:p:fixture:1', 'pub:c:fixture:1']);
  assert.match(await f.press('pub:p:fixture:1'), /al menos un destino/);
  assert.match(await f.press('pub:t:fixture:1:0', 9), /no disponible/);
  await f.press('pub:t:fixture:1:0');
  await f.press('pub:c:fixture:1');
  assert.equal(f.saved().phase, 'cancelled');
  assert.match(await f.press('pub:p:fixture:1'), /venció/);
  assert.equal(f.delivered.length, 0);
  await f.review.show('fixture', 1, 2);
  const round = f.saved().round;
  await f.press('pub:t:fixture:' + round + ':0');
  await f.press('pub:t:fixture:' + round + ':1');
  await f.press('pub:t:fixture:' + round + ':0');
  await f.press('pub:t:fixture:' + round + ':0');
  const confirm = 'pub:p:fixture:' + round;
  await Promise.all([f.press(confirm), f.press(confirm)]);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.delivered.map(d => d.payload), [{ chat_id: -1001, text }, { chat_id: -1002, text }]);
  assert.ok(f.saved().destinations.every(d => d.status === 'published' && d.receipts[0].message_ids[0] === 34));
  f.restart();
  await f.review.show('fixture', 1, 2);
  assert.match(f.ui.at(-1).text, /✅ Prueba 0\n✅ Prueba 1/);
  await f.press(confirm);
  assert.equal(f.delivered.length, 2);
});

test('reintenta solo partes rechazadas y excluye los envíos de estado incierto', async t => {
  const copy = text + 'a'.repeat(1025);
  let rejected = false;
  const f = setup(t, (method, { chat_id }) => {
    if (method === 'sendMediaGroup') return [{ message_id: 11 }, { message_id: 12 }];
    if (chat_id === -1001) throw Error('fixture_timeout');
    if (!rejected) {
      rejected = true;
      throw Object.assign(Error('fixture_rejected'), { definiteRejection: true });
    }
    return { message_id: 14 };
  }, copy);
  await f.approve();
  await f.press('pub:t:fixture:1:0');
  await f.press('pub:t:fixture:1:1');
  await f.press('pub:f:fixture:1');
  await f.press('pub:p:fixture:1');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.saved().destinations.map(d => d.status), ['uncertain', 'failed']);
  assert.deepEqual(f.delivered[0].payload.media.map(p => p.media), ['fixture-photo-1', 'fixture-photo-2']);
  assert.equal(f.delivered[1].payload.text, copy);
  const retry = keys(f.ui.at(-1))[0];
  f.restart();
  await f.press(retry);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.saved().destinations.map(d => d.status), ['uncertain', 'published']);
  assert.equal(f.delivered.length, 5);
  assert.deepEqual(f.delivered.at(-1), { method: 'sendMessage', payload: { chat_id: -1002, text: copy } });
  await f.press(retry);
  assert.equal(f.delivered.length, 5);
});

test('una foto puede llevar la copia íntegra como caption y un álbum utiliza un único caption', () => {
  assert.deepEqual(telegramParts(text, ['p1']), [['sendPhoto', { photo: 'p1', caption: text }]]);
  const [[method, { media }]] = telegramParts(text, ['p1', 'p2']);
  assert.equal(method, 'sendMediaGroup');
  assert.equal(media[0].caption, text);
  assert.equal(media[1].caption, undefined);
});

test('solo un rechazo explícito 4xx de la API habilita el reintento', async () => {
  for (const [response, expected] of [
    [Response.json({ ok: false }, { status: 403 }), true],
    [Response.json({ ok: false }, { status: 503 }), false],
    [new Response('', { status: 429 }), false],
  ]) {
    const call = telegramCaller('ficticio', async () => response);
    await assert.rejects(call('sendMessage', { text }), { definiteRejection: expected });
  }
});
