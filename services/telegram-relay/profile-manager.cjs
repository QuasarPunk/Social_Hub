const { randomBytes } = require('node:crypto');
const { mkdirSync, readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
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
const editSystem = 'Editá el perfil editorial Markdown existente. Usá la configuración editorial y el Markdown completos como referencia. Aplicá únicamente los cambios pedidos y conservá el resto del texto, su estructura, ejemplos y preferencias. Si hay una propuesta anterior, trabajá sobre su Markdown y respetá sus cambios, salvo instrucción explícita en contrario. Devolvé un resumen y una lista changes de reemplazos puntuales. Cada before debe copiar un fragmento exacto, no vacío y único del Markdown de partida; cada after contiene el reemplazo. Incluí name, aliases o description solo si cambia el nombre visible, los alias o la descripción, respectivamente. Actualizá también las menciones pertinentes en el Markdown cuando cambie el nombre. Si modificás aliases, devolvé la lista completa deseada. No inventes información institucional ni modifiques credenciales, plataformas, destinos o conexiones.';
const proposalFields = {
  summary: { type: 'string' }, name: { type: 'string' },
  aliases: { type: 'array', items: { type: 'string' } }, description: { type: 'string' },
};
const schema = {
  type: 'object', additionalProperties: false, required: ['markdown', 'summary'],
  properties: { ...proposalFields, markdown: { type: 'string' } },
};
const editSchema = {
  ...schema, required: ['summary', 'changes'], properties: { ...proposalFields, changes: {
    type: 'array', items: { type: 'object', additionalProperties: false, required: ['before', 'after'],
      properties: { before: { type: 'string' }, after: { type: 'string' } } },
  } },
};
const slug = /^[a-z0-9][a-z0-9_-]{0,34}$/;
const nonempty = value => typeof value === 'string' && value.isWellFormed() && !!value.trim();
const key = () => randomBytes(6).toString('hex');
const button = (text, action) => ({ text, callback_data: 'pm:' + action });
const home = () => [button('🏠 Menú principal', 'home')];

function patchMarkdown(markdown, changes) {
  if (!Array.isArray(changes)) throw new EditorialError('invalid_provider_response');
  for (const change of changes) {
    if (!nonempty(change?.before) || typeof change.after !== 'string') throw new EditorialError('invalid_provider_response');
    const at = markdown.indexOf(change.before);
    if (at === -1 || at !== markdown.lastIndexOf(change.before)) throw new EditorialError('invalid_provider_response');
    markdown = markdown.slice(0, at) + change.after + markdown.slice(at + change.before.length);
  }
  return markdown;
}

function createProjectStore(directory, projects, markdownDirectory) {
  mkdirSync(directory, { recursive: true });
  const builtIn = new Map(projects);
  const archived = new Map();
  const get = id => typeof id === 'string' && slug.test(id) ? readRecord(directory, id) : null;
  for (const name of readdirSync(directory)) {
    if (!name.endsWith('.json') || !slug.test(name.slice(0, -5))) continue;
    const id = name.slice(0, -5);
    const saved = get(id);
    if (saved?.profile?.project_id !== id || !nonempty(saved.markdown)) {
      throw Error('invalid_managed_project');
    }
    if (saved.profile.active === false) {
      projects.delete(id);
      archived.set(id, saved.profile);
    } else projects.set(id, saved.profile);
  }
  const occupied = (name, except) => [...projects.values(), ...archived.values()].some(profile => profile.project_id !== except &&
    [profile.project_id, profile.name, ...profile.aliases].some(alias => normalize(alias) === normalize(name)));
  function snapshot(id) {
    const saved = get(id);
    if (saved) return saved;
    const profile = builtIn.get(id);
    if (!profile) return null;
    let markdown;
    if (markdownDirectory) {
      try { markdown = readFileSync(join(markdownDirectory, id + '.md'), 'utf8'); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    return { content_id: id, profile, markdown: markdown?.trim() ? markdown : [
      '# ' + profile.name, profile.identity.description, 'Público: ' + profile.audience.description,
      'Tono: ' + profile.communication.tone.join(', '), 'Temas: ' + profile.editorial.topics.join(', '),
      'Restricciones: ' + profile.editorial.restrictions.join(', '),
    ].join('\n\n') };
  }
  function save(bundle) {
    saveRecord(directory, bundle, false);
    const { project_id: id, active } = bundle.profile;
    if (active) {
      archived.delete(id);
      projects.set(id, bundle.profile);
    } else {
      projects.delete(id);
      archived.set(id, bundle.profile);
    }
  }
  function check(profile, except) {
    if (!nonempty(profile.name) || [...profile.name].length > 128 || !Array.isArray(profile.aliases) ||
      profile.aliases.some(alias => !nonempty(alias) || [...alias].length > 128) ||
      [profile.name, ...profile.aliases].some(name => occupied(name, except))) throw Error('project_conflict');
  }
  function versions(id) {
    const current = snapshot(id);
    return current ? [current, ...(current.versions ?? []).slice().reverse()] : [];
  }
  function revise(id, expected, proposal, now) {
    const bundle = snapshot(id);
    if (!bundle?.profile.active || bundle.profile.profile_version !== expected) throw Error('project_stale');
    const old = bundle.profile;
    const profile = { ...old, name: proposal.name, aliases: proposal.aliases, profile_version: expected + 1,
      identity: { ...old.identity, description: proposal.description ?? old.identity.description } };
    check(profile, id);
    save({ ...bundle, profile, markdown: proposal.markdown, updated_at: new Date(now()).toISOString(),
      versions: [...(bundle.versions ?? []), { profile: old, markdown: bundle.markdown }] });
  }
  function setActive(id, active, expected) {
    const bundle = snapshot(id);
    if (!bundle || bundle.profile.active === active ||
      (expected !== undefined && bundle.profile.profile_version !== expected)) throw Error('project_stale');
    if (active) {
      if (projects.size >= 100) throw Error('project_conflict');
      check(bundle.profile, id);
    }
    save({ ...bundle, profile: { ...bundle.profile, active } });
  }
  function activate(state, now) {
    const saved = [...projects.keys()].find(id => get(id)?.creation_token === state.token);
    if (saved) return saved;
    const name = state.preview.name ?? state.name;
    const aliases = state.preview.aliases ?? [name];
    if (projects.size >= 100) throw Error('project_conflict');
    check({ name, aliases });
    const prefix = normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'proyecto';
    let id = prefix;
    for (let suffix = 2; occupied(id) || get(id); suffix++) id = prefix + '-' + suffix;
    const profile = {
      schema_version: '1.0', profile_version: 1, project_id: id, active: true, name,
      aliases, identity: { description: state.preview.description ?? state.preview.summary },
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
  return { get, occupied, activate, snapshot, versions, revise, setActive,
    archived, isArchived: id => archived.has(id) };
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
    ...(state?.step ? [[button(state.project ? 'Continuar administración' : 'Continuar creación', 'resume')], cancel(state)] : []),
  ]);
  const cancel = state => [button('❌ Cancelar', 'cancel:' + state.token)];
  function ask(chat, state, stop) {
    const rows = [cancel(state)];
    if (state.step === 'style') rows.unshift([button('Omitir y generar', 'generate:' + state.token)]);
    return send(chat, state.step === 'revision' && state.project
      ? '¿Qué querés cambiar en el perfil de ' + state.name + '?\n\nPodés modificar su nombre, identidad, objetivos, público, estilo comunicacional o preferencias editoriales. Contame con tus propias palabras.'
      : question[state.step], stop, rows);
  }
  async function preview(chat, state, stop) {
    const chunks = telegramChunks('Perfil propuesto para ' + (state.preview.name ?? state.name) + '\n\n' + state.preview.summary);
    for (const [i, chunk] of chunks.entries()) {
      await send(chat, chunk, stop, i === chunks.length - 1 ? [
        [button(state.project ? '✅ Guardar cambios' : '✅ Aprobar y crear proyecto', 'approve:' + state.token)],
        [button(state.project ? '✏️ Seguir editando' : '✏️ Editar perfil', 'revise:' + state.token)], cancel(state),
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
        const source = job.project && store.snapshot(job.project);
        if (job.project && (!source?.profile.active || source.profile.profile_version !== job.version)) throw Error('project_stale');
        const profile = source?.profile;
        const configuration = profile && { name: profile.name, aliases: profile.aliases, identity: profile.identity,
          audience: profile.audience, communication: profile.communication, editorial: profile.editorial, preferences: profile.preferences };
        const input = job.project ? { configuration, markdown: source.markdown, previous: job.preview, revisions: job.revisions }
          : { name: job.name, context: job.context, style: job.style, revisions: job.revisions, previous: job.preview?.markdown,
            ...(job.preview?.name && { proposedName: job.preview.name }), ...(job.preview?.aliases && { proposedAliases: job.preview.aliases }) };
        const { plan } = await provider.plan({ system: job.project ? editSystem : system +
          ' Incluí name o aliases solo si el usuario solicita cambiarlos.', schema: job.project ? editSchema : schema, input }, stop);
        const markdown = job.project ? patchMarkdown(job.preview?.markdown ?? source.markdown, plan?.changes) : plan?.markdown;
        if (!nonempty(markdown) || !nonempty(plan?.summary) ||
          (plan.name !== undefined && !nonempty(plan.name)) ||
          (plan.description !== undefined && !nonempty(plan.description)) ||
          (plan.aliases !== undefined && (!Array.isArray(plan.aliases) || !plan.aliases.every(nonempty)))) {
          throw new EditorialError('invalid_provider_response');
        }
        if (stop?.aborted || get(id)?.token !== job.token) return;
        const next = { ...job, step: 'preview', preview: {
          name: plan.name ?? job.preview?.name ?? job.name,
          aliases: plan.aliases ?? job.preview?.aliases ?? profile?.aliases,
          description: plan.description ?? job.preview?.description ?? profile?.identity.description,
          markdown, summary: plan.summary,
        } };
        put(id, next);
        await preview(chat, next, stop);
      } catch (error) {
        if (stop?.aborted || get(id)?.token !== job.token) return;
        log('profile.generate ' + sanitizedEditorialFailure(error));
        const text = error.message === 'project_stale' ? 'El proyecto cambió. Cancelá esta edición y abrí el perfil vigente.'
          : error.code === 'provider_consent_required'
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
    const [action, value, extra] = query.data.slice(3).split(':');
    const state = get(id);
    if (action === 'home') await main(chat, stop, state);
    else if (action === 'resume' && state?.step) {
      if (state.step === 'preview') await preview(chat, state, stop);
      else if (state.step === 'archive') await confirmArchive(chat, state, stop);
      else if (state.step === 'ready') await send(chat, 'Podés continuar con tu perfil.', stop,
        [[button('Generar perfil', 'generate:' + state.token)], cancel(state)]);
      else await ask(chat, state, stop);
    }
    else if (action === 'post') {
      if (state?.step) return 'Terminá o cancelá la operación de perfil primero.';
      await send(chat, 'Enviame tu idea. Si nombrás el proyecto al comienzo, puedo identificarlo directamente.', stop);
    } else if (action === 'list' && /^\d{1,2}$/.test(value ?? '')) {
      const items = [...projects.values()];
      const page = Math.min(Number(value), Math.max(0, Math.ceil(items.length / 10) - 1));
      const rows = items.slice(page * 10, page * 10 + 10).map(p => [button(p.name, 'view:' + p.project_id)]);
      const navigation = [];
      if (page > 0) navigation.push(button('Anterior', 'list:' + (page - 1)));
      if ((page + 1) * 10 < items.length) navigation.push(button('Siguiente', 'list:' + (page + 1)));
      if (navigation.length) rows.push(navigation);
      rows.push([button('＋ Crear proyecto', 'new')]);
      if (store.archived.size) rows.push([button('Proyectos archivados', 'archived:0')]);
      rows.push(home());
      await send(chat, '📁 Mis proyectos', stop, rows);
    } else if (action === 'view') {
      const profile = projects.get(value);
      if (!profile) return 'Proyecto no disponible.';
      const summary = store.get(value)?.profile.identity.description ?? [
        profile.identity.description, 'Público: ' + profile.audience.description, 'Tono: ' + profile.communication.tone.join(', '),
      ].join('\n\n');
      const chunks = telegramChunks(profile.name + '\n\n' + summary);
      for (const [i, chunk] of chunks.entries()) await send(chat, chunk, stop,
        i === chunks.length - 1 ? [[button('✏️ Editar perfil', 'edit:' + value)],
          [button('📄 Consultar perfil', 'consult:' + value)],
          [button('🗑️ Eliminar proyecto', 'archive:' + value)], [button('⬅️ Volver', 'list:0')]] : undefined);
    } else if (action === 'consult' || action === 'version') {
      const revisions = store.versions(value);
      const item = action === 'consult' ? revisions[0] : revisions.find(row => row.profile.profile_version === Number(extra));
      if (!item || !projects.has(value)) return 'Perfil no disponible.';
      const current = revisions[0].profile.profile_version === item.profile.profile_version;
      const rows = [[button('⬅️ Volver', 'view:' + value)]];
      if (revisions.length > 1) rows.unshift([button('Versiones anteriores', 'history:' + value + ':0')]);
      if (!current) rows.unshift([button('Recuperar esta versión', 'recover:' + value + ':' + extra)]);
      const chunks = telegramChunks(item.profile.name + ' · versión ' + item.profile.profile_version + '\n\n' + item.markdown);
      for (const [i, chunk] of chunks.entries()) await send(chat, chunk, stop, i === chunks.length - 1 ? rows : undefined);
    } else if (action === 'history' && /^\d{1,8}$/.test(extra ?? '')) {
      if (!projects.has(value)) return 'Proyecto no disponible.';
      const revisions = store.versions(value).slice(1);
      const page = Math.min(Number(extra), Math.max(0, Math.ceil(revisions.length / 10) - 1));
      const rows = revisions.slice(page * 10, page * 10 + 10).map(item =>
        [button('Versión ' + item.profile.profile_version, 'version:' + value + ':' + item.profile.profile_version)]);
      if ((page + 1) * 10 < revisions.length) rows.push([button('Siguiente', 'history:' + value + ':' + (page + 1))]);
      rows.push([button('⬅️ Volver', 'consult:' + value)]);
      await send(chat, 'Versiones anteriores', stop, rows);
    } else if (action === 'archived' && /^\d{1,2}$/.test(value ?? '')) {
      const items = [...store.archived.values()];
      const page = Math.min(Number(value), Math.max(0, Math.ceil(items.length / 10) - 1));
      const rows = items.slice(page * 10, page * 10 + 10).map(profile =>
        [button('Recuperar ' + profile.name, 'restore:' + profile.project_id)]);
      if ((page + 1) * 10 < items.length) rows.push([button('Siguiente', 'archived:' + (page + 1))]);
      rows.push([button('⬅️ Volver', 'list:0')]);
      await send(chat, 'Proyectos archivados', stop, rows);
    } else if (action === 'restore') {
      if (!store.isArchived(value)) return 'Este proyecto ya está activo o no está disponible.';
      try { store.setActive(value, true); }
      catch (error) { if (error.message !== 'project_conflict') throw error; return 'Hay un conflicto con el catálogo activo.'; }
      await send(chat, 'Proyecto recuperado.', stop, [[button('Ver proyecto', 'view:' + value)]]);
    } else if (['edit', 'archive', 'recover'].includes(action)) {
      const profile = projects.get(value);
      if (!profile) return 'Proyecto no disponible.';
      if (state?.step || capture.active?.(chat, user) || review?.hasPending?.(chat, user)) return 'Terminá o cancelá la operación pendiente.';
      const next = { token: key(), project: value, version: profile.profile_version, name: profile.name,
        step: action === 'archive' ? 'archive' : 'revision', revisions: [] };
      if (action === 'recover') {
        const item = store.versions(value).slice(1).find(row => row.profile.profile_version === Number(extra));
        if (!item) return 'Versión no disponible.';
        next.step = 'preview';
        next.preview = { name: item.profile.name, aliases: item.profile.aliases, markdown: item.markdown,
          description: item.profile.identity.description, summary: 'Recuperar la versión ' + extra + ' como nueva versión vigente.' };
      }
      put(id, next);
      if (next.step === 'archive') await confirmArchive(chat, next, stop);
      else if (next.step === 'preview') await preview(chat, next, stop);
      else await ask(chat, next, stop);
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
      else if (action === 'archive-ok' && state.step === 'archive') {
        try { store.setActive(state.project, false, state.version); }
        catch (error) { if (error.message !== 'project_stale') throw error; return 'El proyecto cambió. Abrilo nuevamente.'; }
        put(id, {});
        await send(chat, 'Proyecto archivado. Su historial se conserva.', stop,
          [[button('Proyectos archivados', 'archived:0')], home()]);
      }
      else if (action === 'generate' && ['style', 'ready', 'preview'].includes(state.step)) {
        generate(id, chat, user, state, stop);
        return 'Preparando el perfil.';
      } else if (action === 'revise' && state.step === 'preview') {
        const next = { ...state, token: key(), step: 'revision' };
        put(id, next);
        await ask(chat, next, stop);
      } else if (action === 'approve' && state.step === 'preview') {
        try {
          if (state.project) store.revise(state.project, state.version, state.preview, now);
          else store.activate(state, now);
        }
        catch (error) {
          if (error.message === 'project_stale') return 'El proyecto cambió. Cancelá esta edición y abrí el perfil vigente.';
          if (error.message !== 'project_conflict') throw error;
          return 'No se puede crear el proyecto con ese nombre o el catálogo está lleno.';
        }
        put(id, {});
        await send(chat, state.project ? '✅ Cambios guardados.' :
          '🚀 ¡Tu proyecto está listo!\n\nYa podés enviarme ideas para generar tus primeras publicaciones.', stop);
      } else return 'Acción no disponible.';
    }
    return '';
  }
  function confirmArchive(chat, state, stop) {
    return send(chat, '¿Querés eliminar ' + state.name + ' de tus proyectos activos? Su historial se conservará y podrás recuperarlo posteriormente.',
      stop, [[button('Confirmar archivado', 'archive-ok:' + state.token)], cancel(state)]);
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
      await send(chat, 'Respondé con texto o usá /cancelar.', stop);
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
