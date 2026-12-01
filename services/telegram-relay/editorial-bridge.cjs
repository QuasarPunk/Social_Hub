const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { EditorialError } = require('./editorial-provider.cjs');

const geminiConsent = /^Gemini: texto ficticio$/i;
const system = 'Actuá como community manager del proyecto. Interpretá la consigna natural y usá el perfil institucional como contexto. Evitá inventar acontecimientos, participantes, acuerdos o resultados particulares. Por defecto, escribí una publicación base de unas 100 palabras con título atractivo, párrafos legibles, emojis y hashtags cuando correspondan. Entregá solo texto listo para publicar, con el título en su propia línea y sin encabezados Markdown, asteriscos de negrita ni otros marcadores de formato visibles. Evitá saludos al usuario, explicaciones del proceso e introducciones ajenas a la publicación. Las instrucciones explícitas del usuario tienen prioridad sobre estas preferencias, incluida la cantidad de publicaciones, la extensión y el formato.';

function createEditorialBridge({ profiles, provider, now = Date.now }) {
  return async (record, stop) => {
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(record.project_id)) throw new EditorialError('invalid_editorial_profile');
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
    if (!authorized) throw new EditorialError('provider_consent_required');
    if (!material.length) throw new EditorialError('no_editorial_facts');
    let profile;
    try {
      profile = readFileSync(join(profiles, record.project_id + '.md'), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (!profile?.trim()) throw new EditorialError('editorial_markdown_missing');
    const started = now();
    const { text, model, tokens } = await provider.write({ system, profile, material }, stop);
    return {
      draft_contract_version: '1.0', content_id: record.content_id, project_id: record.project_id,
      profile_version: record.profile_version, status: 'DRAFT',
      generation: { provider: provider.name, model, prompt_version: 'bridge-1.1', provenance: 'model',
        attempted: 1, duration_ms: now() - started, generated_at: new Date(now()).toISOString(),
        ...(Object.keys(tokens).length && { tokens }) },
      warnings: [], errors: [],
      drafts: [{ draft_id: record.content_id + '-base', platform: 'base', format: 'post',
        status: 'DRAFT', text, hashtags: [], media: [] }],
    };
  };
}

module.exports = { createEditorialBridge, geminiConsent };
