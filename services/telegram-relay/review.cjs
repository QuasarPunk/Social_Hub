const { mkdirSync, readdirSync } = require('node:fs');
const { readRecord, saveRecord } = require('./editorial.cjs');
const { telegramChunks } = require('./editorial-preview.cjs');
const { sanitizedEditorialFailure } = require('./editorial-provider.cjs');

const draftId = /^[a-z0-9][a-z0-9_-]{0,45}$/;
const callback = /^rv:([aerd]):([a-z0-9][a-z0-9_-]{0,45}):([1-9][0-9]{0,9})$/;
const prompts = {
  e: 'Copiá la publicación de arriba, editá el texto y respondé a este mensaje con la versión completa.',
  r: 'Respondé a este mensaje con instrucciones para Gemini. Usá solo material ficticio autorizado.',
};

function createReview({ records, drafts, history, capture, revise, callTelegram, expectedBot, log, now = Date.now }) {
  mkdirSync(history, { recursive: true });
  const busy = new Set();
  const timestamp = () => new Date(now()).toISOString();
  const send = (chat_id, text, signal, extra) => callTelegram('sendMessage', { chat_id, text, ...extra }, 5000, signal);
  const store = state => saveRecord(history, state, false);
  const current = state => state.versions.at(-1);
  function ownedRecord(id, chat, user) {
    if (!draftId.test(id) || !capture?.permitted(chat, user)) return null;
    const record = readRecord(records, id);
    return record?.status === 'CLASSIFIED' && record.chat_id === chat &&
      (record.user_id === user || record.user_id == null && chat === user) ? record : null;
  }
  function load(id) {
    const saved = readRecord(history, id);
    if (saved) return saved;
    const lot = readRecord(drafts, id);
    const draft = lot?.drafts?.find(item => item.platform === 'base' && item.status === 'DRAFT');
    if (!draft || typeof draft.text !== 'string') return null;
    return { content_id: id, status: 'DRAFT', versions: [{
      number: 1, action: 'generated', text: draft.text, created_at: lot.generation?.generated_at ?? timestamp(),
      generation: lot.generation,
    }] };
  }
  async function display(state, chat, signal) {
    if (state.status !== 'DRAFT') {
      if (state.status === 'APPROVED') {
        await send(chat, 'Este borrador ya está aprobado para futura distribución.', signal);
        for (const chunk of telegramChunks(current(state).text)) await send(chat, chunk, signal);
      } else await send(chat, 'Este borrador fue descartado. Su historial se conserva.', signal);
      return;
    }
    const version = current(state);
    const button = (action, text) => ({ text, callback_data: 'rv:' + action + ':' + state.content_id + ':' + version.number });
    const keyboard = { inline_keyboard: [
      [button('a', '✅ Aprobar'), button('e', '✏️ Editar')],
      [button('r', '🔄 Regenerar'), button('d', '🗑️ Descartar')],
    ] };
    const chunks = telegramChunks(version.text);
    for (const [i, chunk] of chunks.entries()) {
      await send(chat, chunk, signal, i === chunks.length - 1 ? { reply_markup: keyboard } : undefined);
    }
  }
  async function show(id, chat, user, signal) {
    const state = ownedRecord(id, chat, user) && load(id);
    if (state) await display(state, chat, signal);
  }
  async function press(query, signal) {
    const match = callback.exec(query.data);
    if (!match) return 'Acción inválida.';
    const [, action, id, number] = match;
    const chat = query.message?.chat?.id;
    const user = query.from?.id;
    if (!ownedRecord(id, chat, user)) return 'Borrador no disponible para este usuario.';
    if (busy.has(id)) return 'Ya hay un cambio en curso.';
    const state = load(id);
    if (!state || state.status !== 'DRAFT' || current(state).number !== Number(number)) {
      return 'Este botón ya no corresponde a un borrador vigente.';
    }
    if (action === 'a' || action === 'd') {
      const status = action === 'a' ? 'APPROVED' : 'DISCARDED';
      store({ ...state, status, pending: undefined, decision: { action: status, version: Number(number), at: timestamp() } });
      return action === 'a' ? 'Publicación aprobada para futura distribución.' : 'Borrador descartado. Su historial se conserva.';
    }
    busy.add(id);
    try {
      if (action === 'e') {
        for (const chunk of telegramChunks(current(state).text)) await send(chat, chunk, signal);
      }
      const prompt = await send(chat, prompts[action], signal, { reply_markup: { force_reply: true } });
      if (!Number.isSafeInteger(prompt?.message_id)) throw Error('invalid_message_id');
      store({ ...state, pending: { action, prompt_id: prompt.message_id, version: Number(number) } });
      return action === 'e' ? 'Respondé con la publicación editada.' : 'Respondé con las instrucciones de cambio.';
    } finally {
      busy.delete(id);
    }
  }
  function isReply(message) {
    const target = message.reply_to_message;
    return !!target?.from?.is_bot && target.from.username?.toLowerCase() === expectedBot?.toLowerCase()
      && Object.values(prompts).includes(target.text);
  }
  async function reply(message, signal) {
    const chat = message.chat.id;
    const user = message.from?.id;
    if (!capture?.permitted(chat, user)) return;
    const target = message.reply_to_message.message_id;
    const state = readdirSync(history).filter(name => name.endsWith('.json') && draftId.test(name.slice(0, -5)))
      .map(name => readRecord(history, name.slice(0, -5)))
      .find(state => state?.pending?.prompt_id === target && ownedRecord(state.content_id, chat, user));
    if (!state || state.status !== 'DRAFT' || state.pending.version !== current(state).number) {
      await send(chat, 'Esta solicitud de revisión venció. Usá los botones de la versión vigente.', signal);
      return;
    }
    const id = state.content_id;
    if (busy.has(id)) return;
    if (typeof message.text !== 'string' || !message.text.trim()) {
      await send(chat, 'Respondé con un mensaje de texto.', signal);
      return;
    }
    busy.add(id);
    try {
      const version = current(state);
      const action = state.pending.action;
      const updated = action === 'e' ? { text: message.text } :
        await revise(ownedRecord(id, chat, user), version.text, message.text, signal);
      signal?.throwIfAborted();
      const next = { ...state, pending: undefined, versions: [...state.versions, {
        number: version.number + 1, action: action === 'e' ? 'edited' : 'regenerated', created_at: timestamp(), ...updated,
      }] };
      store(next);
      await display(next, chat, signal);
    } catch (error) {
      if (!signal?.aborted) {
        log('review.reply ' + sanitizedEditorialFailure(error));
        await send(chat, 'No se pudo completar la revisión. Usá /borrador para consultar la versión guardada o reintentá la respuesta.', signal);
      }
    } finally {
      busy.delete(id);
    }
  }
  return { show, press, isReply, reply };
}

module.exports = { createReview };
