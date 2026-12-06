const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { createConnections, readDestinations } = require('../services/telegram-relay/connection-manager.cjs');
const { createPublisher } = require('../services/telegram-relay/publisher.cjs');
const { pollCallbacks } = require('../services/telegram-relay/callbacks.cjs');

test('conecta por ChatShared, verifica permisos y administra asociaciones aisladas', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-connections-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const config = join(root, 'destinations.json');
  const legacy = { id: 'fixture-original', name: 'Original', project_id: 'otro', platform: 'telegram',
    destination_id: -30, active: true, mode: 'automatic' };
  fs.writeFileSync(config, JSON.stringify([legacy]));
  const users = new Map([[7, 'creator'], [8, 'member']]);
  const membership = new Map([[-10, { status: 'member' }], [-20, { status: 'administrator', can_post_messages: false }]]);
  const calls = [];
  const ui = [];
  const outputs = [];
  const callTelegram = async (method, data) => {
    calls.push(method);
    if (method === 'getChat') return { id: data.chat_id, type: data.chat_id === -20 ? 'channel' : 'supergroup',
      title: data.chat_id === -20 ? 'Canal de prueba' : 'Grupo de prueba',
      permissions: { can_send_messages: true, can_send_photos: true } };
    if (method === 'getChatMember') return data.user_id === 99 ? membership.get(data.chat_id) : { status: users.get(data.user_id) };
    if (data.chat_id >= 0) {
      ui.push(data);
      return { message_id: ui.length };
    }
    outputs.push({ method, data });
    return { message_id: 50 };
  };
  const projects = ['prueba', 'otro'];
  const store = { permits: (project, user) => projects.includes(project) && [7, 8].includes(user),
    epoch: id => id, snapshot: id => ({ profile: { name: id } }) };
  const version = { number: 2, text: 'Título\n\nTexto exacto 🌱' };
  const record = { content_id: 'draft', project_id: 'prueba', capture: { materials: [{ type: 'photo', telegram_media: { file_id: 'photo' } }] } };
  let connections, publisher;
  function restart() {
    connections = createConnections({ directory: join(root, 'connections'), config, store,
      capture: { permitted: (chat, user) => chat === user && [7, 8].includes(user) }, expectedBot: 'FixtureBot',
      callTelegram, resumeDraft: (...args) => publisher.open(...args) });
    connections.setBot({ id: 99 });
    publisher = createPublisher({ directory: join(root, 'publisher'), config, callTelegram,
      connect: connections.open, verifyDelivery: connections.delivery,
      approved: (id, chat, user) => id === 'draft' && chat === 7 && user === 7 ? { record, version } : undefined });
  }
  restart();
  const query = (data, user = 7) => ({ data, from: { id: user }, message: { chat: { id: user }, message_id: 40 } });
  const keyboard = () => ui.at(-1).reply_markup.inline_keyboard.flat();
  const action = prefix => keyboard().find(item => item.callback_data?.startsWith(prefix)).callback_data;
  const press = (prefix, user) => connections.press(query(action('cm:' + prefix + ':'), user));
  async function choose(id, user = 7) {
    await press('pick', user);
    const picker = ui.at(-2).reply_markup.keyboard[0][id === -20 ? 1 : 0].request_chat;
    assert.equal(picker.chat_is_channel, id === -20);
    if (id === -20) {
      assert.equal(picker.bot_administrator_rights.can_post_messages, true);
      assert.equal(picker.bot_administrator_rights.can_delete_messages, false);
    } else assert.equal(picker.bot_administrator_rights, undefined);
    const message = { chat: { id: user }, from: { id: user }, chat_shared: { request_id: picker.request_id, chat_id: id } };
    await connections.route(message);
  }
  await publisher.open('draft', 7, 7);
  await publisher.press(query(action('pub:n:')));
  await choose(-10);
  assert.equal(readDestinations(config).length, 1);
  const confirmation = action('cm:confirm:');
  assert.match(await connections.press(query(confirmation, 8)), /venció/);
  await connections.press(query(confirmation));
  assert.match(ui.at(-1).text, /Dónde querés publicar/);
  assert.equal(outputs.length, 0);
  assert.equal(readDestinations(config)[1].owner_user_id, 7);
  await publisher.press(query(action('pub:t:')));
  await publisher.press(query(action('pub:f:')));
  await publisher.press(query(action('pub:p:')));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(outputs[0], { method: 'sendPhoto', data: { chat_id: -10, photo: 'photo', caption: version.text } });

  await connections.open(7, 7, 'prueba');
  await choose(-10);
  assert.match(await press('confirm'), /ya está asociado/);
  await connections.open(8, 8, 'prueba');
  await choose(-10, 8);
  assert.match(ui.at(-1).text, /Solo un administrador/);
  await connections.open(7, 7, 'prueba');
  await choose(-20);
  assert.match(ui.at(-1).text, /permiso para publicar/);
  membership.set(-20, { status: 'administrator', can_post_messages: true });
  restart();
  await press('check');
  await press('confirm');
  assert.equal(readDestinations(config).filter(row => row.project_id === 'prueba').length, 2);
  await connections.open(7, 7, 'otro');
  await choose(-10);
  await press('confirm');
  assert.equal(readDestinations(config).filter(row => row.destination_id === -10).length, 2);

  membership.set(-20, { status: 'left' });
  connections.member({ chat: { id: -20, type: 'channel' }, new_chat_member: { user: { id: 99 }, status: 'left' } });
  assert.equal(readDestinations(config).find(row => row.destination_id === -20).connection_status, 'unavailable');
  await connections.open(7, 7, 'prueba');
  await press('list');
  const channel = keyboard().find(item => item.text.includes('Canal de prueba')).callback_data;
  await connections.press(query(channel));
  await press('verify');
  assert.match(ui.at(-1).text, /Sin permisos/);
  membership.set(-20, { status: 'administrator', can_post_messages: true });
  await press('verify');
  assert.match(ui.at(-1).text, /Disponible para publicar/);
  await press('rename');
  await connections.route({ chat: { id: 7 }, from: { id: 7 }, text: 'Canal renombrado' });
  assert.match(ui.at(-1).text, /Canal renombrado/);
  await press('list');
  const group = keyboard().find(item => item.text.includes('Grupo de prueba')).callback_data;
  await connections.press(query(group));
  await press('remove');
  await press('unlink');
  assert.equal(readDestinations(config).filter(row => row.destination_id === -10).length, 1);
  assert.deepEqual(readDestinations(config)[0], legacy);
  assert.equal(outputs.length, 1);
  assert.ok(calls.every(method => ['getChat', 'getChatMember', 'sendMessage', 'editMessageReplyMarkup', 'sendPhoto'].includes(method)));
});

test('el polling único enruta ChatShared y my_chat_member sin capturar contenido', async () => {
  const controller = new AbortController();
  const seen = [];
  let polled = false;
  await pollCallbacks({
    expectedBot: 'FixtureBot', allowedChats: new Set([7]), log: () => {},
    dispatchMessage: () => assert.fail('Los mensajes de conexión no son capturas'),
    connections: {
      setBot: bot => seen.push(bot.id),
      press: async query => { seen.push(query.data); return ''; },
      route: async message => { seen.push(message.chat_shared.request_id); return true; },
      member: event => seen.push(event.new_chat_member.status),
    },
    callTelegram: async (method, params) => {
      if (method === 'getMe') return { id: 99, username: 'FixtureBot' };
      if (method === 'getWebhookInfo') return { url: '' };
      if (method === 'answerCallbackQuery') return true;
      assert.equal(method, 'getUpdates');
      assert.deepEqual(params.allowed_updates, ['message', 'callback_query', 'my_chat_member']);
      if (polled) { controller.abort(); return []; }
      polled = true;
      return [
        { update_id: 10, callback_query: { id: 'fixture', data: 'cm:pick:fixture' } },
        { update_id: 11, message: { chat: { id: 7 }, chat_shared: { request_id: 10 } } },
        { update_id: 12, my_chat_member: { new_chat_member: { status: 'left' } } },
      ];
    },
  }, controller.signal);
  assert.deepEqual(seen, [99, 'cm:pick:fixture', 10, 'left']);
});
