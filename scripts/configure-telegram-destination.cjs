const { spawnSync } = require('node:child_process');
const { readFileSync, renameSync, unlinkSync, writeFileSync } = require('node:fs');
const { randomUUID } = require('node:crypto');
const { join } = require('node:path');

function relay(source) {
  const result = spawnSync('docker', ['exec', '-i', 'social_hub-telegram-relay-1', 'node', '-'], {
    input: source, encoding: 'utf8', timeout: 25000,
  });
  if (result.status !== 0) throw Error(result.stdout?.trim() || 'relay_no_disponible');
  return result.stdout.trim();
}

function destinationId(value) {
  const link = /^(?:https:\/\/)?t\.me\/c\/(\d+)\/\d+(?:\/\d+)?(?:\?[^\s]*)?$/.exec(value ?? '');
  const id = link ? -(1_000_000_000_000 + Number(link[1])) : /^-\d+$/.test(value ?? '') ? Number(value) : null;
  if (!Number.isSafeInteger(id) || id >= 0) throw Error('Se requiere un enlace privado de mensaje t.me/c/… o un ID Bot API negativo.');
  return id;
}

function main() {
  const [reference, title, ...projects] = process.argv.slice(2);
  const id = destinationId(reference);
  if (!title?.trim() || !projects.length || !projects.every(project => /^[a-z0-9][a-z0-9_-]{0,25}$/.test(project))) {
    throw Error('Indicá el nombre esperado del chat y al menos un proyecto.');
  }
  const destination = { id, title, projects };
  console.log(relay(`
    const fs = require('node:fs');
    const { telegramCaller } = require('/app/server.cjs');
    const value = ${JSON.stringify(destination)};
    (async () => {
      const call = telegramCaller(fs.readFileSync('/run/secrets/telegram_bot_token','utf8').trim());
      const bot = await call('getMe', {});
      if (bot.username?.toLowerCase() !== 'yoursocialhub_bot') throw Error('bot_inesperado');
      const chat = await call('getChat', { chat_id: value.id });
      if (chat.id !== value.id || chat.title !== value.title ||
          !['group','supergroup','channel'].includes(chat.type)) throw Error('chat_no_coincide');
      const membership = await call('getChatMember', {chat_id: chat.id, user_id: bot.id});
      if (membership.status !== 'creator' && (membership.status !== 'administrator' ||
          (chat.type === 'channel' && membership.can_post_messages !== true))) throw Error('permisos_insuficientes');
      console.log('Identidad del destino y permisos de publicación verificados.');
    })().catch(error => {
      console.log(/^[a-z_]+$/.test(error.message) ? error.message : 'telegram_verificacion_fallida');
      process.exitCode = 1;
    });
  `));
  const file = join(process.env.LOCALAPPDATA, 'SocialHub', 'alt-editorial-profiles', 'destinations.json');
  let rows = [];
  try { rows = JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (!Array.isArray(rows)) throw Error('destinations.json debe contener una lista.');
  for (const project_id of new Set(projects)) {
    const existing = rows.findIndex(row => row.project_id === project_id && row.platform === 'telegram' && row.destination_id === id);
    const code = existing >= 0 ? rows[existing].id : project_id + '-laboratorio';
    const row = { id: code, project_id, platform: 'telegram', name: title, destination_id: id, active: true, mode: 'automatic' };
    if (existing >= 0) rows[existing] = row;
    else {
      if (rows.some(other => other.project_id === project_id && other.id === code)) throw Error('Identificador local ya ocupado.');
      rows.push(row);
    }
  }
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temporary, JSON.stringify(rows, null, 2) + '\n', { flag: 'wx' });
    renameSync(temporary, file);
  } finally {
    try { unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  console.log(relay(`
    const fs = require('node:fs');
    const path = require('node:path');
    const assert = require('node:assert/strict');
    const { createPublisher } = require('/app/publisher.cjs');
    const value = ${JSON.stringify(destination)};
    const root = fs.mkdtempSync('/dev/shm/publisher-config-');
    (async () => {
      try {
        for (const project_id of value.projects) {
          let menu;
          const publisher = createPublisher({
            directory: root, config: path.join(process.env.EDITORIAL_MARKDOWN_DIR, 'destinations.json'),
            approved: () => ({ record: { project_id }, version: { number: 1 } }),
            callTelegram: async (_, payload) => { menu = payload.reply_markup; },
          });
          await publisher.open(project_id, 1, 2);
          assert.ok(menu?.inline_keyboard.flat().some(button => button.text === '☐ ' + value.title + ' — Telegram'));
          const state = JSON.parse(fs.readFileSync(path.join(root, project_id + '.json'),'utf8'));
          assert.ok(state.destinations.some(row => row.name === value.title && row.destination_id === value.id));
        }
        console.log('Social Publisher reconoce el destino en todos los proyectos solicitados.');
      } finally { fs.rmSync(root, {recursive: true, force: true}); }
    })().catch(() => { console.log('publisher_config_no_reconocida'); process.exitCode = 1; });
  `));
}

try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
