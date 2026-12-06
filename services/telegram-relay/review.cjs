const { mkdirSync, readdirSync } = require('node:fs');
const { readRecord, saveRecord } = require('./editorial.cjs');
const { telegramChunks } = require('./editorial-preview.cjs');
const { sanitizedEditorialFailure } = require('./editorial-provider.cjs');

const draftId = /^[a-z0-9][a-z0-9_-]{0,45}$/;
const callback = /^rv:([aerd]):([a-z0-9][a-z0-9_-]{0,45}):([1-9][0-9]{0,9})$/;
const priorPrompt = 'Respondé a este mensaje con instrucciones para Gemini. Usá solo material ficticio autorizado.';
const prompts = {
  e: '✏️ Copiá la publicación, modificá lo que quieras y enviame el texto completo. Lo utilizaré exactamente como lo escribas, sin intervención.',
  r: '¿Qué querés cambiar? Respondé con tus instrucciones o usá /cancelar.',
};

function createReview({ records, drafts, history, capture, revise, openPublisher, callTelegram, expectedBot, log, now = Date.now }) {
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
      [button('a', '✅ Aprobar'), button('e', '✏️ Editar manualmente')],
      [button('r', '🔄 Regenerar'), button('d', '❌ Descartar')],
    ] };
    const chunks = telegramChunks(version.text);
    let sent;
    for (const [i, chunk] of chunks.entries()) {
      sent = await send(chat, chunk, signal, i === chunks.length - 1 ? { reply_markup: keyboard } : undefined);
    }
    return sent;
  }
  async function show(id, chat, user, signal) {
    const state = ownedRecord(id, chat, user) && load(id);
    if (state?.status === 'APPROVED' && openPublisher) return openPublisher(id, chat, user, signal);
    if (state) return display(state, chat, signal);
  }
  function approved(id, chat, user) {
    const record = ownedRecord(id, chat, user);
    if (!record) return;
    const state = load(id);
    if (state?.status !== 'APPROVED') return;
    const version = current(state);
    if (state.decision?.version === version.number) return { record, version };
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
      if (action === 'a' && openPublisher) await openPublisher(id, chat, user, signal);
      return action === 'a' ? 'Publicación aprobada para futura distribución.' : 'Borrador descartado. Su historial se conserva.';
    }
    busy.add(id);
    try {
      const draft = current(state).text;
      const markup = action === 'e' && [...draft].length <= 256 && draft.length > 0
        ? { inline_keyboard: [[{ text: 'Copiar publicación', copy_text: { text: draft } }]] }
        : { force_reply: true };
      const prompt = await send(chat, prompts[action], signal, { reply_markup: markup });
      if (!Number.isSafeInteger(prompt?.message_id)) throw Error('invalid_message_id');
      if (!ownedRecord(id, chat, user)) return 'Borrador no disponible.';
      for (const previous of pendingFor(chat, user)) {
        if (previous.content_id !== id) store({ ...previous, pending: undefined });
      }
      store({ ...state, pending: { action, prompt_id: prompt.message_id, version: Number(number) } });
      return action === 'e' ? 'Enviá la publicación completa.' : 'Respondé con las instrucciones de cambio.';
    } finally {
      busy.delete(id);
    }
  }
  function isReply(message) {
    const target = message.reply_to_message;
    return !!target?.from?.is_bot && target.from.username?.toLowerCase() === expectedBot?.toLowerCase()
      && [...Object.values(prompts), priorPrompt].includes(target.text);
  }
  function pendingFor(chat, user) {
    return readdirSync(history).filter(name => name.endsWith('.json') && draftId.test(name.slice(0, -5)))
      .map(name => readRecord(history, name.slice(0, -5)))
      .filter(state => state?.pending && ownedRecord(state.content_id, chat, user))
      .sort((a, b) => b.pending.prompt_id - a.pending.prompt_id);
  }
  async function reply(message, signal, pending = pendingFor(message.chat.id, message.from?.id)) {
    const chat = message.chat.id;
    const user = message.from?.id;
    if (!capture?.permitted(chat, user)) return;
    const target = message.reply_to_message?.message_id;
    const state = target == null ? pending[0]
      : pending.find(row => row.pending.prompt_id === target);
    if (!state || !['e', 'r'].includes(state.pending.action) || state.status !== 'DRAFT' || state.pending.version !== current(state).number) {
      await send(chat, 'Esta solicitud de revisión venció. Usá los botones de la versión vigente.', signal);
      return;
    }
    const id = state.content_id;
    if (busy.has(id)) return;
    if (typeof message.text !== 'string' || !message.text.trim()) {
      await send(chat, 'Respondé con un mensaje de texto.', signal);
      return;
    }
    const manual = state.pending.action === 'e';
    if (manual && [...message.text].length > 4096) {
      await send(chat, 'El texto supera el límite de un mensaje de Telegram. Enviá una versión completa de hasta 4096 caracteres.', signal);
      return;
    }
    busy.add(id);
    try {
      const version = current(state);
      const updated = manual ? { action: 'manual', author_user_id: user, text: message.text }
        : { action: 'regenerated', instructions: message.text,
          ...await revise(ownedRecord(id, chat, user), version.text, message.text,
            state.versions.flatMap(item => item.instructions ? [item.instructions] : []), signal) };
      signal?.throwIfAborted();
      if (!ownedRecord(id, chat, user) || load(id)?.pending?.prompt_id !== state.pending.prompt_id) return;
      const next = { ...state, pending: undefined, versions: [...state.versions, {
        number: version.number + 1, created_at: timestamp(), ...updated,
      }] };
      store(next);
      await display(next, chat, signal);
    } catch (error) {
      if (!signal?.aborted) {
        log('review.reply ' + sanitizedEditorialFailure(error));
        const text = error.code === 'provider_consent_required'
          ? 'Gemini está desactivado. Usá /ia activar y volvé a responder si querés regenerar.'
          : 'No pude completar la revisión. Podés volver a responder o usar /borrador para consultar la versión guardada.';
        await send(chat, text, signal);
      }
    } finally {
      busy.delete(id);
    }
  }
  async function route(message, signal) {
    const chat = message.chat.id;
    const user = message.from?.id;
    if (!capture?.permitted(chat, user)) return false;
    const text = message.text ?? '';
    const command = text.match(/^\/(nuevo|cancelar)(?:@(\w+))?\s*$/i);
    if (command && (!command[2] || command[2].toLowerCase() === expectedBot?.toLowerCase())) {
      const pending = pendingFor(chat, user);
      for (const state of pending) store({ ...state, pending: undefined });
      if (pending.length && command[1].toLowerCase() === 'cancelar') {
        await send(chat, 'Corrección cancelada. Podés enviar una solicitud nueva.', signal);
        return true;
      }
      return false;
    }
    if (/^\/(?:start|menu|ia|listo|borrador)(?:@\w+)?(?:\s|$)/i.test(text)) return false;
    const explicit = isReply(message);
    const pending = pendingFor(chat, user);
    if (!explicit && (!pending.length || (text.startsWith('/') && pending[0].pending.action !== 'e'))) return false;
    const input = explicit ? message : { ...message, reply_to_message: undefined };
    const job = reply(input, signal, pending).catch(() => log('No se pudo responder la revisión.'));
    if (pending.some(state => state.pending.action === 'e')) await job;
    return true;
  }
  return { show, press, isReply, reply, route, approved,
    hasPending: (chat, user) => pendingFor(chat, user).length > 0 };
}

module.exports = { createReview };
