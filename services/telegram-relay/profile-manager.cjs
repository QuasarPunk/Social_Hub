const { randomBytes } = require('node:crypto');
const { mkdirSync, readdirSync } = require('node:fs');
const { readRecord, saveRecord, normalize } = require('./editorial.cjs');
const { EditorialError, sanitizedEditorialFailure } = require('./editorial-provider.cjs');
const { telegramChunks } = require('./editorial-preview.cjs');

const welcome = '👋 ¡Bienvenido a Social Hub!\n\nTu community manager y gestor de redes sociales, directamente en Telegram.\n\nCreá tus proyectos, enviá tus ideas, aprobá tus publicaciones y distribuí tu contenido. Todo desde una conversación.';
const question = {
  name: '¿Cómo se llama tu proyecto, empresa u organización?',
  context: 'Contame sobre tu proyecto. ¿Qué hacen, qué quieren lograr y a quiénes se dirigen? Podés explicármelo con tus propias palabras.',
  style: '¿Cómo te gustaría comunicarte en redes sociales? Podés describir el tono, los temas principales y aquello que preferís evitar.',
  revision: '¿Qué querés cambiar en el perfil? Respondé con tus instrucciones.',
};
const system = 'Sintetizá un perfil editorial Markdown para Social Hub usando únicamente la información aportada. Incluí identidad, descripción, misión, objetivos, valores, público, temas, voz, estilo y restricciones cuando correspondan. Dejá abiertos los datos desconocidos y distinguí las sugerencias. Agregá tres ejemplos variados de publicaciones, claramente ilustrativos y sin inventar hechos ni citas. Orientá el estilo a títulos claros, párrafos breves, emojis y hashtags pertinentes y unas 100 palabras salvo indicación expresa. Las preferencias explícitas del usuario prevalecen. Si hay un perfil previo y correcciones, respetá el contexto anterior y aplicá las nuevas instrucciones. Devolvé el Markdown y un resumen breve y legible para aprobarlo en Telegram.';
const schema = {
  type: 'object', additionalProperties: false, required: ['markdown', 'summary'],
  properties: { markdown: { type: 'string' }, summary: { type: 'string' } },
};
const slug = /^[a-z0-9][a-z0-9_-]{0,34}$/;
const nonempty = value => typeof value === 'string' && value.isWellFormed() && !!value.trim();
const key = () => randomBytes(6).toString('hex');
const button = (text, action) => ({ text, callback_data: 'pm:' + action });
const home = () => [button('🏠 Menú principal', 'home')];

function createProjectStore(directory, projects) {
  mkdirSync(directory, { recursive: true });
  const get = id => typeof id === 'string' && slug.test(id) ? readRecord(directory, id) : null;
  for (const name of readdirSync(directory)) {
    if (!name.endsWith('.json') || !slug.test(name.slice(0, -5))) continue;
    const id = name.slice(0, -5);
    const saved = get(id);
    if (saved?.profile?.project_id !== id || !nonempty(saved.markdown) || projects.has(id)) {
      throw Error('invalid_managed_project');
    }
    projects.set(id, saved.profile);
  }
  const occupied = name => [...projects.values()].some(profile =>
    [profile.project_id, profile.name, ...profile.aliases].some(alias => normalize(alias) === normalize(name)));
  function activate(state, now) {
    const saved = [...projects.keys()].find(id => get(id)?.creation_token === state.token);
    if (saved) return saved;
    if (occupied(state.name) || projects.size >= 100) throw Error('project_conflict');
    const prefix = normalize(state.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'proyecto';
    let id = prefix;
    for (let suffix = 2; occupied(id) || get(id); suffix++) id = prefix + '-' + suffix;
    const profile = {
      schema_version: '1.0', profile_version: 1, project_id: id, active: true, name: state.name,
      aliases: [state.name], identity: { description: state.preview.summary },
      audience: { description: 'Definida en la memoria editorial.' },
      communication: { language: 'es-AR', tone: ['según la memoria editorial'] },
      editorial: { topics: [], restrictions: [] },
      platforms: { telegram: { enabled: true } },
    };
    saveRecord(directory, { content_id: id, creation_token: state.token, profile, markdown: state.preview.markdown,
      original: { name: state.name, context: state.context, style: state.style, revisions: state.revisions,
        messages: state.messages },
      created_at: new Date(now()).toISOString() }, true);
    projects.set(id, profile);
    return id;
  }
  return { get, occupied, activate };
}

function createProfileManager({ directory, projects, store, capture, review, provider, consent, callTelegram, log, expectedBot, now = Date.now }) {
  mkdirSync(directory, { recursive: true });
  const busy = new Set();
  const actor = (chat, user) => (chat < 0 ? 'g' + -chat : 'p' + chat) + '_' + user;
  const get = id => readRecord(directory, id);
  const put = (id, state) => saveRecord(directory, { ...state, content_id: id }, false);
  const active = (chat, user) => capture?.permitted(chat, user) && !!get(actor(chat, user))?.step;
  const send = (chat_id, text, stop, rows) =>
    callTelegram('sendMessage', { chat_id, text, ...(rows && { reply_markup: { inline_keyboard: rows } }) }, 5000, stop);
  const main = (chat, stop, state) => send(chat, welcome, stop, [
    [button('✍️ Crear publicación', 'post')], [button('📁 Mis proyectos', 'list:0')],
    ...(state?.step ? [[button('Continuar creación', 'resume')], cancel(state)] : []),
  ]);
  const cancel = state => [button('❌ Cancelar', 'cancel:' + state.token)];
  function ask(chat, state, stop) {
    const rows = [cancel(state)];
    if (state.step === 'style') rows.unshift([button('Omitir y generar', 'generate:' + state.token)]);
    return send(chat, question[state.step], stop, rows);
  }
  async function preview(chat, state, stop) {
    const chunks = telegramChunks('Perfil propuesto para ' + state.name + '\n\n' + state.preview.summary);
    for (const [i, chunk] of chunks.entries()) {
      await send(chat, chunk, stop, i === chunks.length - 1 ? [
        [button('✅ Aprobar y crear proyecto', 'approve:' + state.token)],
        [button('🔄 Regenerar perfil', 'revise:' + state.token)], cancel(state),
      ] : undefined);
    }
  }
  function generate(id, chat, user, state, stop) {
    if (busy.has(id)) return;
    const job = { ...state, token: key(), step: 'ready' };
    put(id, job);
    busy.add(id);
    (async () => {
      try {
        if (consent.get(user) !== true) throw new EditorialError('provider_consent_required');
        const { plan } = await provider.plan({ system, schema, input: {
          name: job.name, context: job.context, style: job.style, revisions: job.revisions,
          previous: job.preview?.markdown,
        } }, stop);
        if (!nonempty(plan?.markdown) || !nonempty(plan?.summary)) throw new EditorialError('invalid_provider_response');
        if (stop?.aborted || get(id)?.token !== job.token) return;
        const next = { ...job, step: 'preview', preview: { markdown: plan.markdown, summary: plan.summary } };
        put(id, next);
        await preview(chat, next, stop);
      } catch (error) {
        if (stop?.aborted || get(id)?.token !== job.token) return;
        log('profile.generate ' + sanitizedEditorialFailure(error));
        const text = error.code === 'provider_consent_required'
          ? 'Para generar el perfil, autorizá Gemini con /ia activar y tocá Generar perfil.'
          : 'No pude generar o mostrar el perfil. Tus respuestas se conservaron.';
        await send(chat, text, stop, [[button('Generar perfil', 'generate:' + job.token)], cancel(job)]);
      } finally { busy.delete(id); }
    })().catch(() => log('profile.notice failed'));
  }
  async function press(query, stop) {
    const chat = query.message?.chat?.id;
    const user = query.from?.id;
    if (!capture?.permitted(chat, user)) return 'Acción no autorizada.';
    const id = actor(chat, user);
    const [action, value] = query.data.slice(3).split(':');
    const state = get(id);
    if (action === 'home') await main(chat, stop, state);
    else if (action === 'resume' && state?.step) {
      if (state.step === 'preview') await preview(chat, state, stop);
      else if (state.step === 'ready') await send(chat, 'Podés continuar con tu perfil.', stop,
        [[button('Generar perfil', 'generate:' + state.token)], cancel(state)]);
      else await ask(chat, state, stop);
    }
    else if (action === 'post') {
      if (state?.step) return 'Terminá o cancelá la creación del proyecto primero.';
      await send(chat, 'Enviame tu idea. Si nombrás el proyecto al comienzo, puedo identificarlo directamente.', stop);
    } else if (action === 'list' && /^\d{1,2}$/.test(value ?? '')) {
      const items = [...projects.values()];
      const page = Math.min(Number(value), Math.max(0, Math.ceil(items.length / 10) - 1));
      const rows = items.slice(page * 10, page * 10 + 10).map(p => [button(p.name, 'view:' + p.project_id)]);
      const navigation = [];
      if (page > 0) navigation.push(button('Anterior', 'list:' + (page - 1)));
      if ((page + 1) * 10 < items.length) navigation.push(button('Siguiente', 'list:' + (page + 1)));
      if (navigation.length) rows.push(navigation);
      rows.push([button('＋ Crear proyecto', 'new')], home());
      await send(chat, '📁 Mis proyectos', stop, rows);
    } else if (action === 'view') {
      const profile = projects.get(value);
      if (!profile) return 'Proyecto no disponible.';
      const summary = store.get(value)?.profile.identity.description ?? [
        profile.identity.description, 'Público: ' + profile.audience.description, 'Tono: ' + profile.communication.tone.join(', '),
      ].join('\n\n');
      const chunks = telegramChunks(profile.name + '\n\n' + summary);
      for (const [i, chunk] of chunks.entries()) await send(chat, chunk, stop,
        i === chunks.length - 1 ? [[button('📁 Mis proyectos', 'list:0')], home()] : undefined);
    } else if (action === 'new') {
      if (capture.active?.(chat, user) || review?.hasPending?.(chat, user)) return 'Cerrá o cancelá la captura o corrección pendiente.';
      if (state?.step) return 'Ya hay una creación en curso. Podés cancelarla con /cancelar.';
      const next = { token: key(), step: 'name', revisions: [], messages: [] };
      put(id, next);
      await ask(chat, next, stop);
    } else {
      if (!state?.step || state.token !== value) return 'Este botón ya venció.';
      if (action === 'cancel') {
        put(id, {});
        await main(chat, stop);
      } else if (busy.has(id)) return 'Estoy preparando el perfil.';
      else if (action === 'generate' && ['style', 'ready', 'preview'].includes(state.step)) {
        generate(id, chat, user, state, stop);
        return 'Preparando el perfil.';
      } else if (action === 'revise' && state.step === 'preview') {
        const next = { ...state, token: key(), step: 'revision' };
        put(id, next);
        await ask(chat, next, stop);
      } else if (action === 'approve' && state.step === 'preview') {
        try { store.activate(state, now); }
        catch (error) {
          if (error.message !== 'project_conflict') throw error;
          return 'No se puede crear el proyecto con ese nombre o el catálogo está lleno.';
        }
        put(id, {});
        await send(chat, '🚀 ¡Tu proyecto está listo!\n\nYa podés enviarme ideas para generar tus primeras publicaciones.', stop);
      } else return 'Acción no disponible.';
    }
    return '';
  }
  async function route(message, stop) {
    const chat = message.chat.id;
    const user = message.from?.id;
    if (!capture?.permitted(chat, user)) return false;
    const id = actor(chat, user);
    const text = message.text?.trim() ?? '';
    const command = text.match(/^\/(start|menu|cancelar)(?:@(\w+))?(?:\s+.*)?$/i);
    if (command && (!command[2] || command[2].toLowerCase() === expectedBot?.toLowerCase())) {
      if (command[1].toLowerCase() !== 'cancelar') {
        await main(chat, stop, get(id));
        return true;
      }
      if (!active(chat, user)) return false;
      put(id, {});
      await main(chat, stop);
      return true;
    }
    const state = get(id);
    if (!state?.step) return false;
    if (busy.has(id)) return true;
    if (!text || text.startsWith('/')) {
      await send(chat, 'Para crear el proyecto, respondé con texto o usá /cancelar.', stop);
      return true;
    }
    const next = { ...state, token: key(), messages: [...(state.messages ?? []), message.text] };
    if (state.step === 'name') {
      const named = text.replace(/^(?:mi proyecto se llama|se llama)\s+/i, '');
      const separator = /\r?\n|:\s+/.exec(named);
      const name = separator ? named.slice(0, separator.index) : named;
      if (!name.trim() || [...name.trim()].length > 128 || store.occupied(name.trim())) {
        await send(chat, 'Elegí un nombre breve que todavía no esté en Mis proyectos.', stop, [cancel(state)]);
        return true;
      }
      next.name = name.trim();
      next.context = separator ? named.slice(separator.index + separator[0].length).trim() : '';
      next.step = next.context ? 'style' : 'context';
    } else if (state.step === 'context') {
      next.context = message.text;
      next.step = 'style';
    } else if (state.step === 'style' || state.step === 'revision') {
      if (state.step === 'style') next.style = message.text;
      else next.revisions = [...state.revisions, message.text];
      generate(id, chat, user, next, stop);
      return true;
    } else {
      await send(chat, 'Usá /menu para volver a ver las opciones del perfil.', stop);
      return true;
    }
    put(id, next);
    await ask(chat, next, stop);
    return true;
  }
  return { route, press, active };
}

module.exports = { createProjectStore, createProfileManager };
