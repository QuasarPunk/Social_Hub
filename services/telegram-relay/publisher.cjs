const { mkdirSync } = require('node:fs');
const { readRecord, saveRecord } = require('./editorial.cjs');
const { readDestinations } = require('./connection-manager.cjs');
const { telegramChunks } = require('./editorial-preview.cjs');

const callback = /^pub:([tfpcr]):([a-z0-9][a-z0-9_-]{0,35}):([1-9][0-9]{0,9})(?::([0-9]{1,3}))?$/;

function telegramDestinations(path, project) {
  const rows = readDestinations(path);
  const selected = rows.filter(row => row?.project_id === project && row.active === true &&
    row.platform === 'telegram' && row.mode === 'automatic' && row.connection_status !== 'unavailable');
  if (selected.length > 90 || selected.some(row => !/^[a-z0-9_-]{1,40}$/.test(row.id ?? '') ||
    typeof row.name !== 'string' || !row.name.trim() || !Number.isSafeInteger(row.destination_id) ||
    row.destination_id >= 0) || new Set(selected.map(row => row.id)).size !== selected.length ||
    new Set(selected.map(row => row.destination_id)).size !== selected.length) {
    throw Error('publisher_invalid_destinations');
  }
  return selected.map(({ id, name, destination_id }) => ({ id, name, destination_id }));
}

function telegramParts(text, photos) {
  const parts = [];
  const caption = photos.length > 0 && text.length <= 1024 ? text : undefined;
  for (let i = 0; i < photos.length; i += 10) {
    const batch = photos.slice(i, i + 10);
    const firstCaption = i === 0 ? caption : undefined;
    if (batch.length === 1) parts.push(['sendPhoto', { photo: batch[0], caption: firstCaption }]);
    else parts.push(['sendMediaGroup', { media: batch.map((media, n) => ({
      type: 'photo', media, caption: n === 0 ? firstCaption : undefined,
    })) }]);
  }
  if (caption === undefined) for (const chunk of telegramChunks(text)) parts.push(['sendMessage', { text: chunk }]);
  return parts;
}

function createPublisher({ directory, config, approved, isDeleted = () => false, callTelegram, connect, verifyDelivery,
  log = () => {}, now = Date.now }) {
  mkdirSync(directory, { recursive: true });
  const busy = new Set();
  const save = state => saveRecord(directory, state, false);
  const stamp = () => new Date(now()).toISOString();
  const send = (chat_id, text, stop, reply_markup) =>
    callTelegram('sendMessage', { chat_id, text, reply_markup }, 5000, stop);
  const code = (state, action, index) =>
    'pub:' + action + ':' + state.content_id + ':' + state.round + (index == null ? '' : ':' + index);
  const button = (state, action, text, index) => ({ text, callback_data: code(state, action, index) });
  const connectionsButton = (id, text) => ({ text, callback_data: 'pub:n:' + id });
  const count = state => state.destinations.filter(d => d.selected).length;
  function menu(state) {
    const rows = state.destinations.map((d, i) => [button(state, 't', (d.selected ? '☑ ' : '☐ ') + d.name + ' — Telegram', i)]);
    if (state.photos.length) rows.push([button(state, 'f', (state.includePhotos ? '☑ ' : '☐ ') + 'Incluir fotos (' + state.photos.length + ')')]);
    rows.push([button(state, 'p', 'Publicar (' + count(state) + ')'), button(state, 'c', 'Cancelar')]);
    return { inline_keyboard: rows };
  }
  async function summary(state, chat, stop) {
    const selected = state.destinations.filter(d => d.selected);
    const lines = selected.map(d => {
      if (d.status === 'published') return '✅ ' + d.name;
      if (d.status === 'failed') return '❌ ' + d.name +
        (d.error === 'destination_unavailable' ? ' — verificá la conexión y los permisos' : '');
      return '⚠️ ' + d.name + ' — verificá el destino antes de volver a publicar';
    });
    const retry = selected.some(d => d.status === 'failed');
    const rows = retry ? [[button(state, 'r', 'Reintentar fallidos')]] : [];
    if (connect && selected.some(d => d.error === 'destination_unavailable' || d.error === 'telegram_rejected')) {
      rows.push([connectionsButton(state.content_id, 'Verificar conexiones')]);
    }
    await send(chat, ['Resultado de distribución', ...lines].join('\n'), stop, rows.length ? { inline_keyboard: rows } : undefined);
  }
  async function open(id, chat, user, stop) {
    const source = approved(id, chat, user);
    if (!source || busy.has(id)) return;
    const { record, version } = source;
    if (isDeleted(record.project_id)) return send(chat, 'Este proyecto ya no está disponible.', stop);
    const saved = readRecord(directory, id);
    if (saved?.phase === 'dispatch') {
      for (const destination of saved.destinations.filter(d => d.status === 'sending')) {
        destination.status = 'uncertain';
        destination.error = 'telegram_unconfirmed';
      }
      save(saved);
      await summary(saved, chat, stop);
      return true;
    }
    const destinations = telegramDestinations(config, record.project_id);
    if (!destinations.length) {
      await send(chat, '✅ Publicación aprobada. Este proyecto todavía no tiene destinos disponibles.', stop,
        connect ? { inline_keyboard: [[connectionsButton(id, 'Conectar o verificar destinos')]] } : undefined);
      return true;
    }
    const photos = (record.capture?.materials ?? []).filter(item => item.type === 'photo' &&
      typeof item.telegram_media?.file_id === 'string' && item.telegram_media.file_id).map(item => item.telegram_media.file_id);
    const state = {
      content_id: id, version: version.number, round: (saved?.round ?? 0) + 1, phase: 'select',
      project_id: record.project_id, includePhotos: false, photos,
      destinations: destinations.map(d => ({ ...d, selected: false, status: 'pending', receipts: [] })),
    };
    save(state);
    await send(chat, '✅ Publicación aprobada.\n\n¿Dónde querés publicar?', stop, menu(state));
    return true;
  }
  async function publish(state, version, chat, stop, retry, active) {
    const parts = telegramParts(version.text, state.includePhotos ? state.photos : []);
    const targets = state.destinations.filter(d => d.selected && d.status === (retry ? 'failed' : 'pending'));
    for (const destination of targets) destination.status = 'failed';
    state.phase = 'dispatch';
    state.round++;
    save(state);
    for (const destination of targets) {
      if (!active.some(d => d.id === destination.id && d.destination_id === destination.destination_id) ||
        verifyDelivery && !await verifyDelivery(state.project_id, destination, stop)) {
        if (!readRecord(directory, state.content_id)) return;
        destination.status = 'failed';
        destination.error = 'destination_unavailable';
        save(state);
        continue;
      }
      for (const [method, payload] of parts.slice(destination.receipts.length)) {
        stop?.throwIfAborted();
        if (!readRecord(directory, state.content_id)) return;
        if (isDeleted(state.project_id)) {
          destination.status = 'failed';
          destination.error = 'project_deleted';
          save(state);
          break;
        }
        if (verifyDelivery && !telegramDestinations(config, state.project_id)
          .some(row => row.id === destination.id && row.destination_id === destination.destination_id)) {
          destination.status = 'failed';
          destination.error = 'destination_unavailable';
          save(state);
          break;
        }
        destination.status = 'sending';
        delete destination.error;
        destination.updated_at = stamp();
        save(state);
        try {
          const result = await callTelegram(method, { chat_id: destination.destination_id, ...payload }, 20000, stop);
          if (!readRecord(directory, state.content_id)) return;
          const messages = (Array.isArray(result) ? result : [result]).map(item => item?.message_id);
          if (messages.length !== (method === 'sendMediaGroup' ? payload.media.length : 1) ||
            !messages.every(Number.isSafeInteger)) throw Error('invalid_telegram_receipt');
          destination.receipts.push({ method, message_ids: messages, at: stamp() });
          destination.status = destination.receipts.length === parts.length ? 'published' : 'failed';
          destination.updated_at = stamp();
          save(state);
        } catch (error) {
          if (!readRecord(directory, state.content_id)) return;
          destination.status = error.definiteRejection ? 'failed' : 'uncertain';
          destination.error = error.definiteRejection ? 'telegram_rejected' : 'telegram_unconfirmed';
          destination.updated_at = stamp();
          save(state);
          break;
        }
      }
    }
    if (!stop?.aborted) await summary(state, chat, stop);
  }
  async function press(query, stop) {
    const connection = /^pub:n:([a-z0-9][a-z0-9_-]{0,35})$/.exec(query.data);
    if (connection && connect) {
      const [, id] = connection;
      const chat = query.message?.chat?.id;
      const user = query.from?.id;
      const source = approved(id, chat, user);
      return source ? connect(chat, user, source.record.project_id, stop, id) : 'Publicación no disponible para este usuario.';
    }
    const match = callback.exec(query.data);
    if (!match) return 'Acción inválida.';
    const [, action, id, round, index] = match;
    const chat = query.message?.chat?.id;
    const source = approved(id, chat, query.from?.id);
    if (!source) return 'Publicación no disponible para este usuario.';
    if (isDeleted(source.record.project_id)) return 'Este proyecto ya no está disponible.';
    if (busy.has(id)) return 'La distribución está en curso.';
    const state = readRecord(directory, id);
    if (!state || state.version !== source.version.number || state.round !== Number(round)) return 'Este menú ya venció.';
    if (action === 'r' ? state.phase !== 'dispatch' : state.phase !== 'select') return 'Este menú ya se cerró.';
    if (action === 'p' || action === 'r') {
      if (action === 'p' && !count(state)) return 'Seleccioná al menos un destino.';
      if (action === 'r' && !state.destinations.some(d => d.selected && d.status === 'failed')) return 'No hay destinos fallidos para reintentar.';
      const active = telegramDestinations(config, state.project_id);
      busy.add(id);
      publish(state, source.version, chat, stop, action === 'r', active)
        .catch(() => log('publisher.dispatch failed')).finally(() => busy.delete(id));
      return 'Distribuyendo la versión aprobada.';
    }
    if (action === 'c') {
      state.phase = 'cancelled';
      state.round++;
    } else if (action === 'f' && state.photos.length) {
      state.includePhotos = !state.includePhotos;
    } else if (action === 't' && state.destinations[Number(index)]) {
      const destination = state.destinations[Number(index)];
      destination.selected = !destination.selected;
    } else return 'Acción inválida.';
    save(state);
    await callTelegram('editMessageReplyMarkup', {
      chat_id: chat, message_id: query.message.message_id,
      reply_markup: action === 'c' ? { inline_keyboard: [] } : menu(state),
    }, 5000, stop).catch(() => log('publisher.menu refresh_failed'));
    return action === 'c' ? 'Distribución cancelada.' : 'Selección actualizada.';
  }
  return { open, press };
}

module.exports = { createPublisher, telegramParts };
