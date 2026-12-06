const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { atomicWrite, readRecord, saveRecord } = require('./editorial.cjs');
const { sanitizedEditorialFailure } = require('./editorial-provider.cjs');

function createConsent(directory) {
  mkdirSync(directory, { recursive: true });
  const path = user => join(directory, String(user) + '.json');
  const valid = user => Number.isSafeInteger(user) && user > 0;
  return {
    get(user) {
      if (!valid(user)) return;
      try { return JSON.parse(readFileSync(path(user), 'utf8')).enabled; }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    },
    set(user, enabled) {
      if (!valid(user)) throw Error('invalid_consent_user');
      atomicWrite(path(user), JSON.stringify({ enabled }) + '\n');
    },
  };
}

function automaticDrafts({ records, editorial, review, callTelegram, log }) {
  const running = new Set();
  return async (record, stop) => {
    const id = record.content_id;
    if (running.has(id) || readRecord(records, id)?.telegram_draft_message_id != null) return;
    running.add(id);
    try {
      try {
        await editorial.request(id, stop);
      } catch (error) {
        if (stop?.aborted || !readRecord(records, id)) return;
        log('editorial.automatic ' + sanitizedEditorialFailure(error));
        const text = error.code === 'provider_consent_required'
          ? 'Para generar con Gemini, usá /ia activar y después /borrador.'
          : 'No pude generar el borrador. Tu captura se conserva. Usá /borrador para reintentar.';
        await callTelegram('sendMessage', { chat_id: record.chat_id, text }, 5000, stop);
        return;
      }
      const sent = await review.show(id, record.chat_id, record.user_id ?? record.chat_id, stop);
      const current = readRecord(records, id);
      if (current && Number.isSafeInteger(sent?.message_id)) {
        saveRecord(records, { ...current, telegram_draft_message_id: sent.message_id }, false);
      }
    } finally { running.delete(id); }
  };
}

async function handleConsent(message, { consent, capture, callTelegram, expectedBot }, stop) {
  const command = message.text?.match(/^\/ia(?:@(\w+))?(?:\s+(activar|desactivar))?\s*$/i);
  if (!command || !consent) return false;
  if (command[1] && command[1].toLowerCase() !== expectedBot?.toLowerCase()) return true;
  const chat = message.chat.id;
  const user = message.from?.id;
  if (!capture?.permitted(chat, user)) return true;
  if (command[2]) consent.set(user, command[2].toLowerCase() === 'activar');
  const text = consent.get(user)
    ? 'Gemini está autorizado para tus solicitudes editoriales. Para revocarlo, usá /ia desactivar.'
    : 'Gemini está desactivado. Para autorizar el envío de contexto editorial a Gemini API Free, usá /ia activar.';
  await callTelegram('sendMessage', { chat_id: chat, text }, 5000, stop);
  return true;
}

module.exports = { createConsent, automaticDrafts, handleConsent };
