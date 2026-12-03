const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { EditorialError } = require('./editorial-provider.cjs');

const geminiConsent = /^Gemini: texto ficticio$/i;
const system = 'Actuá como community manager del proyecto. Interpretá la consigna natural y usá el perfil institucional como contexto. Evitá inventar acontecimientos, participantes, acuerdos o resultados particulares. No inventes citas textuales ni atribuciones a personas reales. Sin una fuente fiable, evitá presentar una cita como auténtica. Por defecto, escribí una publicación base de unas 100 palabras con título atractivo, párrafos legibles, emojis y hashtags cuando correspondan. Entregá solo texto listo para publicar, con el título en su propia línea y sin encabezados Markdown, asteriscos de negrita ni otros marcadores de formato visibles. Evitá saludos al usuario, explicaciones del proceso e introducciones ajenas a la publicación. Las instrucciones explícitas del usuario tienen prioridad sobre estas preferencias, incluida la cantidad de publicaciones, la extensión y el formato.';

function createEditorialBridge({ profiles, provider, consent, managedProfile, isArchived = () => false, now = Date.now }) {
  function readProfile(record) {
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(record.project_id)) throw new EditorialError('invalid_editorial_profile');
    if (isArchived(record.project_id)) throw new EditorialError('project_archived', 409);
    let profile;
    try {
      profile = managedProfile?.(record.project_id, record.profile_version) ?? readFileSync(join(profiles, record.project_id + '.md'), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (!profile?.trim()) throw new EditorialError('editorial_markdown_missing');
    return profile;
  }
  async function write(record, material, stop, instruction = system) {
    const profile = readProfile(record);
    const started = now();
    const { text, model, tokens } = await provider.write({ system: instruction, profile, material }, stop);
    if (isArchived(record.project_id)) throw new EditorialError('project_archived', 409);
    return { text, generation: { provider: provider.name, model, prompt_version: 'bridge-1.2', provenance: 'model',
      attempted: 1, duration_ms: now() - started, generated_at: new Date(now()).toISOString(),
      ...(Object.keys(tokens).length && { tokens }) } };
  }
  function originalMaterial(record) {
    let authorized = false;
    const material = [];
    const items = record.capture?.materials ?? [{ type: record.type, text: record.instruction }];
    if (!Array.isArray(items)) throw new EditorialError('invalid_capture_contract');
    for (const item of items) {
      if (typeof item.text === 'string') {
        const text = item.type === 'text'
          ? item.text.replace(/^[ \t]*Gemini: texto ficticio[ \t]*(?:\r?\n|$)/gim, () => {
            authorized = true;
            return '';
          }) : item.text;
        if (text.trim()) material.push(text);
      }
      if (['voice', 'audio'].includes(item.type) && item.transcription?.text?.trim()) {
        material.push('Transcripción:\n' + item.transcription.text);
      }
    }
    if (!(consent?.get(record.user_id ?? record.chat_id) ?? authorized)) throw new EditorialError('provider_consent_required');
    if (!material.length) throw new EditorialError('no_editorial_facts');
    return material;
  }
  const generate = async (record, stop) => {
    const material = originalMaterial(record);
    const { text, generation } = await write(record, material, stop);
    return {
      draft_contract_version: '1.0', content_id: record.content_id, project_id: record.project_id,
      profile_version: record.profile_version, status: 'DRAFT',
      generation,
      warnings: [], errors: [],
      drafts: [{ draft_id: record.content_id + '-base', platform: 'base', format: 'post',
        status: 'DRAFT', text, hashtags: [], media: [] }],
    };
  };
  generate.revise = (record, text, changes, previous, stop) => write(record, [
    'Solicitud original y material asociado:', ...originalMaterial(record),
    ...previous.map(change => 'Modificación anterior:\n' + change),
    'Publicación vigente:\n' + text, 'Cambios solicitados ahora:\n' + changes,
  ], stop, system + ' Revisá la publicación vigente respetando la solicitud original y las modificaciones anteriores. Aplicá únicamente los cambios solicitados ahora por el usuario. Conservá el contenido, la estructura y el estilo que no haya pedido modificar.');
  return generate;
}

module.exports = { createEditorialBridge, geminiConsent };
