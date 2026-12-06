const { randomBytes, randomInt } = require('node:crypto');
const { mkdirSync, readFileSync } = require('node:fs');
const { atomicWrite, readRecord, saveRecord } = require('./editorial.cjs');

function readDestinations(config) {
  let rows;
  try { rows = JSON.parse(readFileSync(config, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  if (!Array.isArray(rows)) throw Error('publisher_invalid_destinations');
  return rows;
}

const group = type => ['group', 'supergroup'].includes(type);
const admin = member => ['administrator', 'creator'].includes(member?.status);
function canPublish(chat, member) {
  if (chat.type === 'channel') return member?.status === 'creator' ||
    (member?.status === 'administrator' && member.can_post_messages === true);
  if (!group(chat.type)) return false;
  if (admin(member)) return true;
  const rights = member?.status === 'restricted' && member.is_member ? member
    : member?.status === 'member' ? chat.permissions : null;
  return rights?.can_send_messages === true && rights?.can_send_photos === true;
}

const rights = channel => ({
  is_anonymous: false, can_manage_chat: true, can_delete_messages: false,
  can_manage_video_chats: false, can_restrict_members: false, can_promote_members: false,
  can_change_info: false, can_invite_users: false, can_post_stories: false,
  can_edit_stories: false, can_delete_stories: false,
  ...(channel && { can_post_messages: true }),
});
const token = () => randomBytes(8).toString('hex');

function createConnections({ directory, config, store, capture, callTelegram, canStart = () => true,
  resumeDraft, expectedBot, now = Date.now }) {
  mkdirSync(directory, { recursive: true });
  let botId;
  const get = user => readRecord(directory, 'u' + user);
  const put = (user, state) => saveRecord(directory, { ...state, content_id: 'u' + user }, false);
  const authorized = (chat, user) => Number.isSafeInteger(user) && chat === user && capture?.permitted(chat, user);
  const valid = (state, user) => state?.key && now() < state.expires && store.permits(state.project, user) &&
    store.epoch(state.project) === state.epoch;
  const save = rows => atomicWrite(config, JSON.stringify(rows, null, 2) + '\n');
  const rowsFor = project => readDestinations(config).filter(row => row?.project_id === project && row.platform === 'telegram' && row.active === true);
  const permittedRow = (row, user) => row && (row.owner_user_id == null || row.owner_user_id === user);
  const getRow = (state, id) => rowsFor(state.project).find(row => row.id === id);
  function change(project, id, apply) {
    const rows = readDestinations(config);
    const at = rows.findIndex(row => row?.project_id === project && row.platform === 'telegram' && row.id === id);
    if (at < 0) return;
    const row = apply(rows[at]);
    if (row) rows[at] = row;
    else rows.splice(at, 1);
    save(rows);
    return row;
  }
  const send = (chat_id, text, stop, reply_markup) => callTelegram('sendMessage', { chat_id, text, reply_markup }, 5000, stop);
  const inline = rows => ({ inline_keyboard: rows });
  const button = (state, action, text, arg) => ({ text, callback_data: 'cm:' + action + ':' + state.key + (arg ? ':' + arg : '') });
  const back = state => button(state, 'menu', '⬅️ Volver');
  function menu(user, state, stop) {
    return send(user, 'Redes y destinos · ' + store.snapshot(state.project).profile.name + '\n\nTelegram · ' +
      rowsFor(state.project).length + ' destinos conectados', stop, inline([
      [button(state, 'pick', '➕ Conectar grupo o canal')], [button(state, 'list', 'Consultar destinos')],
      [{ text: '⬅️ Volver al proyecto', callback_data: 'pm:view:' + state.project + '.' + state.epoch }],
      ...(state.draft ? [[button(state, 'resume', 'Volver a publicación aprobada')]] : []),
    ]));
  }
  async function open(chat, user, project, stop, draft) {
    if (!authorized(chat, user)) return 'Abrí el chat privado con el bot para administrar destinos.';
    if (!store.permits(project, user)) return 'Proyecto no disponible para este usuario.';
    const state = { project, draft, epoch: store.epoch(project), key: token(), expires: now() + 30 * 60 * 1000, step: 'menu' };
    put(user, state);
    await menu(user, state, stop);
    return '';
  }
  function listing(user, state, stop, page = 0) {
    const rows = rowsFor(state.project);
    const keyboard = rows.slice(page * 8, page * 8 + 8).map(row =>
      [button(state, 'view', (row.connection_status === 'unavailable' ? '⚠️ ' : '') + row.name, row.id)]);
    const nav = [];
    if (page > 0) nav.push(button(state, 'list', 'Anterior', String(page - 1)));
    if ((page + 1) * 8 < rows.length) nav.push(button(state, 'list', 'Siguiente', String(page + 1)));
    if (nav.length) keyboard.push(nav);
    keyboard.push([back(state)]);
    return send(user, rows.length ? 'Destinos de Telegram' : 'Todavía no hay destinos de Telegram.', stop, inline(keyboard));
  }
  function details(user, state, row, stop) {
    const kind = row.destination_type === 'channel' ? 'Canal' : group(row.destination_type) ? 'Grupo' : 'Tipo pendiente de verificar';
    const status = row.connection_status === 'unavailable' ? 'Sin permisos de publicación'
      : row.connection_status === 'connected' ? 'Disponible para publicar' : 'Registrado · permisos pendientes de comprobar';
    return send(user, row.name + '\n' + kind + ' · Telegram\n' + status, stop, inline([
      [button(state, 'verify', 'Verificar permisos', row.id)],
      ...(permittedRow(row, user) ? [[button(state, 'rename', 'Cambiar nombre visible', row.id)],
        [button(state, 'remove', 'Desconectar', row.id)]] : []),
      [button(state, 'list', '⬅️ Volver a destinos')],
    ]));
  }
  async function inspect(id, stop, user) {
    if (!botId || !Number.isSafeInteger(id) || id >= 0) return { reason: 'unknown' };
    try {
      const chat = await callTelegram('getChat', { chat_id: id }, 5000, stop);
      if (chat?.id !== id || !(chat.type === 'channel' || group(chat.type))) return { reason: 'invalid' };
      const member = await callTelegram('getChatMember', { chat_id: id, user_id: botId }, 5000, stop);
      if (!canPublish(chat, member)) return { chat, reason: 'permission' };
      if (user != null) {
        const actor = await callTelegram('getChatMember', { chat_id: id, user_id: user }, 5000, stop);
        if (!admin(actor)) return { chat, reason: 'owner' };
      }
      return { chat, ready: true };
    } catch (error) { return { reason: error.definiteRejection ? 'permission' : 'unknown' }; }
  }
  function hint(result, type) {
    if (result.reason === 'owner') return 'Solo un administrador del destino puede conectarlo.';
    if (result.reason === 'unknown') return 'No pude verificar Telegram ahora. Volvé a intentar.';
    return type === 'channel' ? 'Agregá el bot como administrador del canal con permiso para publicar mensajes.'
      : 'Agregá el bot al grupo y habilitá el envío de mensajes y fotos. Si Telegram no permite comprobar quién administra el grupo, verificá los permisos del bot y tu rol.';
  }
  function status(project, row, result) {
    if (result.ready || result.reason === 'permission') {
      return change(project, row.id, current => ({ ...current,
        destination_type: result.chat?.type ?? current.destination_type,
        connection_status: result.ready ? 'connected' : 'unavailable' }));
    }
    return row;
  }
  async function candidate(user, state, stop, confirm = false) {
    const result = await inspect(state.chatId, stop, user);
    if (!valid(get(user), user) || get(user).key !== state.key) return 'Esta conexión venció.';
    if (result.chat && (result.chat.type === 'channel') !== state.channel) return 'El tipo de chat no coincide con la selección.';
    if (!result.ready) {
      await send(user, hint(result, state.channel ? 'channel' : 'group'), stop, inline([
        [button(state, 'check', 'Verificar nuevamente')], [button(state, 'pick', 'Elegir otro destino')], [back(state)],
      ]));
      return '';
    }
    if (!confirm) {
      await send(user, '¿Querés conectar ' + result.chat.title + '?', stop, inline([
        [button(state, 'confirm', '✅ Confirmar conexión')], [back(state)],
      ]));
      return '';
    }
    const rows = readDestinations(config);
    const existing = rows.findIndex(row => row?.project_id === state.project && row.platform === 'telegram' &&
      row.destination_id === state.chatId);
    const prior = rows[existing];
    if (prior && (prior.active === true || !permittedRow(prior, user))) {
      return 'El destino ya está asociado a este proyecto.';
    }
    if (rowsFor(state.project).length >= 90) return 'El proyecto ya alcanzó el máximo de destinos.';
    const link = { id: prior?.id ?? 'tg-' + token(), project_id: state.project, platform: 'telegram', mode: 'automatic', active: true,
      destination_id: state.chatId, name: [...(result.chat.title || 'Destino Telegram')].slice(0, 80).join(''),
      destination_type: result.chat.type, connection_status: 'connected', owner_user_id: user };
    if (prior) rows[existing] = { ...prior, ...link };
    else rows.push(link);
    save(rows);
    const next = { ...state, key: token(), step: 'menu', chatId: undefined };
    put(user, next);
    if (next.draft && await resumeDraft(next.draft, user, user, stop)) return 'Destino conectado.';
    await menu(user, next, stop);
    return 'Destino conectado.';
  }
  async function press(query, stop) {
    const user = query.from?.id;
    const chat = query.message?.chat?.id;
    if (!authorized(chat, user)) return 'Administrá destinos desde el chat privado con el bot.';
    const match = /^cm:([a-z]+):([a-f0-9]{16})(?::([a-z0-9_-]{1,40}))?$/.exec(query.data);
    const state = get(user);
    if (!match || !valid(state, user) || state.key !== match[2]) return 'Este menú venció.';
    const [, action, , arg] = match;
    if (action === 'menu') {
      const next = { ...state, step: 'menu', key: token(), chatId: undefined };
      put(user, next);
      if (state.step === 'pick') await send(user, 'Selección cerrada.', stop, { remove_keyboard: true });
      await menu(user, next, stop);
    } else if (action === 'resume' && state.draft) {
      await resumeDraft(state.draft, chat, user, stop);
    } else if (action === 'pick') {
      if (!canStart(chat, user)) return 'Terminá la operación pendiente antes de conectar un destino.';
      const next = { ...state, step: 'pick', key: token(), chatId: undefined, groupRequest: randomInt(1, 2147483647) };
      const select = (channel, request_id) => ({
        text: channel ? 'Elegir canal' : 'Elegir grupo',
        request_chat: { request_id, chat_is_channel: channel, request_title: true, user_administrator_rights: rights(channel),
          ...(channel && { bot_administrator_rights: rights(true) }) },
      });
      put(user, next);
      await send(user, 'Elegí un grupo o canal que administres.', stop, {
        keyboard: [[select(false, next.groupRequest), select(true, next.groupRequest + 1)]], resize_keyboard: true, one_time_keyboard: true,
      });
      const base = 'https://t.me/' + expectedBot;
      await send(user, 'Si no aparece el destino, agregá primero el bot y volvé a elegirlo. Usá /cancelar para salir.', stop, inline([
        [{ text: 'Agregar a grupo', url: base + '?startgroup=cm_' + next.key },
          { text: 'Agregar a canal', url: base + '?startchannel&admin=post_messages' }], [back(next)],
      ]));
    } else if (['check', 'confirm'].includes(action) && state.step === 'candidate') {
      return candidate(user, state, stop, action === 'confirm');
    } else if (action === 'list') {
      await listing(user, state, stop, /^\d{1,2}$/.test(arg ?? '') ? Number(arg) : 0);
    } else {
      const row = getRow(state, arg);
      if (!row) return 'Destino no disponible.';
      if (action === 'view') await details(user, state, row, stop);
      else if (action === 'verify') {
        const result = await inspect(row.destination_id, stop);
        const updated = status(state.project, row, result);
        if (!result.ready) await send(user, hint(result, row.destination_type), stop);
        if (updated) await details(user, state, updated, stop);
      } else if (!permittedRow(row, user)) return 'Solo la persona responsable puede modificar esta asociación.';
      else if (action === 'rename') {
        if (!canStart(chat, user)) return 'Terminá la operación pendiente antes de editar un destino.';
        const next = { ...state, step: 'rename', destination: row.id, key: token() };
        put(user, next);
        await send(user, 'Enviame el nuevo nombre visible o usá /cancelar.', stop, { force_reply: true });
      } else if (action === 'remove') {
        const next = { ...state, step: 'remove', destination: row.id, key: token() };
        put(user, next);
        await send(user, '¿Desconectar ' + row.name + ' de este proyecto?', stop, inline([
          [button(next, 'unlink', 'Confirmar desconexión', row.id)], [back(next)],
        ]));
      } else if (action === 'unlink' && state.step === 'remove' && state.destination === row.id) {
        change(state.project, row.id, () => null);
        const next = { ...state, step: 'menu', key: token() };
        put(user, next);
        await listing(user, next, stop);
      } else return 'Acción no disponible.';
    }
    return '';
  }
  const active = (chat, user) => authorized(chat, user) && valid(get(user), user) && ['pick', 'rename'].includes(get(user).step);
  async function route(message, stop) {
    const user = message.from?.id;
    const chat = message.chat?.id;
    const groupLink = /^\/start(?:@(\w+))? cm_([a-f0-9]{16})$/.exec(message.text ?? '');
    const fromGroup = group(message.chat?.type) && !!groupLink &&
      (!groupLink[1] || groupLink[1].toLowerCase() === expectedBot.toLowerCase());
    if (!authorized(fromGroup ? user : chat, user)) return false;
    const state = get(user);
    if (fromGroup || message.chat_shared) {
      if (!valid(state, user) || state.step !== 'pick') return true;
      const shared = message.chat_shared;
      const id = fromGroup ? chat : shared.chat_id;
      if (fromGroup ? groupLink[2] !== state.key : ![state.groupRequest, state.groupRequest + 1].includes(shared.request_id)) return true;
      if (!Number.isSafeInteger(id) || id >= 0) return true;
      const next = { ...state, step: 'candidate', key: token(), chatId: id, channel: !fromGroup && shared.request_id === state.groupRequest + 1 };
      put(user, next);
      await send(user, 'Verificando el destino…', stop, { remove_keyboard: true });
      await candidate(user, next, stop);
      return true;
    }
    if (!valid(state, user) || state.step === 'menu') return false;
    const text = message.text?.trim();
    if (/^\/(?:menu|start|nuevo|cancelar)(?:@\w+)?(?:\s|$)/i.test(text ?? '')) {
      put(user, {});
      await send(user, 'Operación de destinos cerrada.', stop, { remove_keyboard: true });
      return /^\/cancelar\b/i.test(text);
    }
    if (state.step !== 'rename' || !text || text.startsWith('/')) return false;
    if ([...text].length > 80 || /[\r\n]/.test(text)) {
      await send(user, 'Elegí un nombre de una sola línea y hasta 80 caracteres.', stop);
      return true;
    }
    const updated = change(state.project, state.destination, row => permittedRow(row, user) ? { ...row, name: text } : row);
    const next = { ...state, step: 'menu', key: token() };
    put(user, next);
    if (updated) await details(user, next, updated, stop);
    return true;
  }
  async function delivery(project, row, stop) {
    const current = getRow({ project }, row.id);
    if (!current || current.destination_id !== row.destination_id) return false;
    const result = await inspect(row.destination_id, stop);
    if (getRow({ project }, row.id)?.destination_id !== row.destination_id) return false;
    status(project, current, result);
    return result.ready === true;
  }
  function member(update) {
    if (update.new_chat_member?.user?.id !== botId) return;
    const membership = update.new_chat_member;
    const denied = ['left', 'kicked'].includes(membership.status) ||
      update.chat.type === 'channel' && !canPublish(update.chat, membership) ||
      membership.status === 'restricted' && !canPublish(update.chat, membership);
    if (!denied) return;
    const rows = readDestinations(config);
    if (!rows.some(row => row?.platform === 'telegram' && row.destination_id === update.chat.id &&
      row.connection_status !== 'unavailable')) return;
    save(rows.map(row => row?.platform === 'telegram' && row.destination_id === update.chat.id
      ? { ...row, connection_status: 'unavailable', destination_type: update.chat.type } : row));
  }
  return { open, press, route, active, delivery, member, setBot: bot => { botId = bot.id; } };
}

module.exports = { createConnections, readDestinations };
