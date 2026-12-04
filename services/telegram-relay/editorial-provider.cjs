const { setTimeout: delay } = require('node:timers/promises');

const editorialCodes = new Set([
  'content_not_classified', 'content_not_found', 'editorial_busy', 'invalid_capture_contract',
  'invalid_content_id', 'invalid_editorial_profile', 'invalid_provider_response', 'no_editorial_facts',
  'no_supported_platforms', 'project_archived', 'provider_auth', 'provider_consent_required', 'provider_quota', 'provider_rejected_input', 'provider_timeout',
  'provider_unavailable', 'editorial_markdown_missing',
]);

function sanitizedEditorialFailure(error) {
  const code = editorialCodes.has(error?.code) ? error.code : 'unknown';
  const reason = typeof error?.reason === 'string' && /^[a-z_]{1,40}$/.test(error.reason) ? error.reason : null;
  return 'code=' + code + (reason ? ' reason=' + reason : '');
}

class EditorialError extends Error {
  constructor(code, status = 422, retryable = false) {
    super(code);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

function ollamaProvider({ url, model, timeoutMs = 80000, fetchModel = fetch }) {
  const endpoint = new URL('/api/chat', url);
  if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password || !model) {
    throw new Error('invalid_editorial_provider_config');
  }
  return {
    name: 'ollama', model,
    async plan({ system, input, schema, images }, stop) {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = stop ? AbortSignal.any([timeout, stop]) : timeout;
      let response;
      try {
        response = await fetchModel(endpoint, {
          method: 'POST', redirect: 'error', signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model, stream: false, format: schema, keep_alive: '2m',
            options: { temperature: 0.2, num_ctx: 4096, num_predict: 1024 },
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: JSON.stringify(input), ...(images.length && { images }) },
            ],
          }),
        });
        if (!response.ok) {
          await response.body?.cancel();
          if (response.status === 429) throw new EditorialError('provider_quota', 429);
          if ([400, 422].includes(response.status)) throw new EditorialError('provider_rejected_input', 502, true);
          throw new EditorialError('provider_unavailable', 503, response.status >= 500);
        }
        return JSON.parse((await response.json()).message.content);
      } catch (error) {
        if (error instanceof EditorialError) throw error;
        if (error instanceof SyntaxError || error instanceof TypeError && response) {
          const failure = new EditorialError('invalid_provider_response', 502, true);
          failure.stage = 'provider_parse';
          throw failure;
        }
        throw new EditorialError(timeout.aborted ? 'provider_timeout' : 'provider_unavailable', 503, true);
      }
    },
  };
}

function geminiProvider({ key, model = 'gemini-3.5-flash-lite', timeoutMs = 30000, fetchModel = fetch }) {
  if (!key || !/^gemini-[a-z0-9.-]+$/.test(model)) throw new Error('invalid_editorial_provider_config');
  const base = 'https://generativelanguage.googleapis.com/v1beta/models/' + model;
  const headers = { 'content-type': 'application/json', 'x-goog-api-key': key };

  async function call(url, options, stop) {
    const timeout = AbortSignal.timeout(timeoutMs);
    try {
      const response = await fetchModel(url, { ...options, headers, redirect: 'error',
        signal: stop ? AbortSignal.any([timeout, stop]) : timeout });
      if (!response.ok) {
        if (response.status === 400) {
          const failure = await response.json().catch(() => null);
          if (failure?.error?.details?.some?.(detail => detail?.reason === 'API_KEY_INVALID')) {
            throw new EditorialError('provider_auth', 502);
          }
          throw new EditorialError('provider_rejected_input', 502);
        }
        if (response.body) await response.body.cancel().catch(() => {});
        if ([401, 403].includes(response.status)) throw new EditorialError('provider_auth', 502);
        if (response.status === 429) throw new EditorialError('provider_quota', 429);
        throw new EditorialError('provider_unavailable', 503, response.status >= 500);
      }
      return await response.json();
    } catch (error) {
      if (error instanceof EditorialError) throw error;
      if (error instanceof SyntaxError) throw new EditorialError('invalid_provider_response', 502, true);
      throw new EditorialError(timeout.aborted ? 'provider_timeout' : 'provider_unavailable', 503, true);
    }
  }

  return {
    name: 'gemini', model,
    async write({ system, profile, material }, stop) {
      const response = await call(base + ':generateContent', { method: 'POST', body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: profile }, ...material.map(text => ({ text }))] }],
      }) }, stop);
      const candidate = response?.candidates?.[0];
      if (response?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') {
        throw new EditorialError('provider_rejected_input', 502);
      }
      const text = candidate?.content?.parts?.filter(part => !part?.thought).map(part => part?.text).join('');
      if (candidate?.finishReason !== 'STOP' || !text?.trim()) throw new EditorialError('invalid_provider_response', 502);
      return { text, model: response.modelVersion ?? model, tokens: geminiTokens(response.usageMetadata) };
    },
    async check() {
      const info = await call(base);
      if (!info?.supportedGenerationMethods?.includes('generateContent')) {
        throw new EditorialError('provider_unavailable', 503);
      }
    },
    async plan({ system, input, schema, attachments = [] }, stop) {
      // Gemini accepts a subset of JSON Schema. The engine still validates all limits.
      const responseJsonSchema = JSON.parse(JSON.stringify(schema, (field, value) => {
        if (['uniqueItems', 'minLength', 'maxLength'].includes(field)) return undefined;
        if (field === 'enum' && value.length === 0) return undefined;
        return value;
      }));
      const response = await call(base + ':generateContent', { method: 'POST', body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) },
          ...attachments.map(inlineData => ({ inlineData }))] }],
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema, maxOutputTokens: 4096 },
      }) }, stop);
      const candidate = response?.candidates?.[0];
      if (response?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') {
        throw new EditorialError('provider_rejected_input', 502);
      }
      if (candidate?.finishReason !== 'STOP' || !Array.isArray(candidate.content?.parts)) {
        throw new EditorialError('invalid_provider_response', 502, true);
      }
      let plan;
      try {
        plan = JSON.parse(candidate.content.parts.filter(part => !part?.thought).map(part => part?.text).join(''));
      } catch {
        throw new EditorialError('invalid_provider_response', 502, true);
      }
      const version = response.modelVersion;
      const tokens = geminiTokens(response.usageMetadata);
      return { plan, metadata: {
        model: /^gemini-[a-z0-9.-]+$/.test(version ?? '') ? version : model,
        ...(Object.keys(tokens).length && { tokens }),
      } };
    },
  };
}

function geminiTokens(usage) {
  return Object.fromEntries(Object.entries({
    input: usage?.promptTokenCount, output: usage?.candidatesTokenCount,
    thinking: usage?.thoughtsTokenCount, total: usage?.totalTokenCount,
  }).filter(([, count]) => Number.isSafeInteger(count) && count >= 0));
}

function lowerFirst(value) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function templateCopy(input, platform, selected = input.fragments) {
  const name = input.profile?.name ?? 'El proyecto';
  const mode = input.intent?.mode ?? 'documental';
  const topic = input.intent?.topics?.[0];
  const facts = Array.isArray(selected) ? selected.map(item => item.text).filter(Boolean) : [];
  const preferences = input.preferences ?? {};
  const topicOpen = {
    instagram: `En ${name} miramos de cerca ${topic}.`,
    facebook: `Desde ${name} compartimos una explicación sobre ${topic}.`,
    linkedin: `En ${name} abordamos ${topic} desde una perspectiva práctica.`,
  };
  const factOpen = {
    instagram: `En ${name} compartimos este material.`,
    facebook: `Desde ${name} compartimos este material con la comunidad.`,
    linkedin: `Desde ${name} presentamos este material como parte de nuestro trabajo.`,
  };
  const close = {
    instagram: `Es una forma de acercar estos contenidos a quienes acompañan ${name}.`,
    facebook: `Queda abierto el espacio para seguir conversando sobre este material de ${name}.`,
    linkedin: `Este material suma contexto a la labor de ${name} y a sus conversaciones con la comunidad.`,
  };
  const sentences = [];
  if ((mode === 'generativo' || mode === 'mixto') && topic) {
    const normalized = String(topic).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    sentences.push(topicOpen[platform] ?? topicOpen.instagram);
    if (/(boton|pulsador|arduino|electron)/.test(normalized)) {
      sentences.push('Un botón pulsador cierra o abre un circuito al accionarlo; con Arduino permite convertir una acción en una señal que el programa puede leer.');
    } else if (/(sensor|ultraso|hc.?sr04|robot)/.test(normalized)) {
      sentences.push('Un sensor de ultrasonido emite una onda y calcula una distancia según el tiempo que tarda en volver el eco; en robótica ayuda a medir proximidad y evitar obstáculos.');
    } else {
      sentences.push('La explicación se apoya en ejemplos generales y aplicaciones concretas, sin atribuirle al proyecto actividades que no fueron informadas.');
    }
    if (facts.length) sentences.push('Como punto de partida, ' + lowerFirst(facts.join(' ')));
  } else {
    sentences.push(factOpen[platform] ?? factOpen.instagram, facts.join(' ') || `Material de ${name}.`);
  }
  sentences.push(preferences.call_to_action === true ? '¿Querés sumar tu experiencia?' : (close[platform] ?? close.instagram));
  const finalSentences = preferences.brief ? sentences.slice(0, 3) : sentences;
  return preferences.bullets === true ? finalSentences.map(item => '• ' + item).join('\n') : finalSentences.join(' ');
}

const templateProvider = {
  name: 'template', model: 'es-platforms-v1',
  async plan({ input }) {
    return {
      destinations: Object.fromEntries(Object.entries(input.platforms).map(([platform, info]) => {
        const selected = input.fragments.slice(0, info.max_fragments);
        return [platform, { copy: templateCopy(input, platform, selected), fragments: selected.map(x => x.id) }];
      })),
      visual: 'sin determinar',
    };
  },
};

async function editorialPlan(provider, request, validate, stop, wait = delay) {
  const tokens = {};
  for (let attempt = 1; attempt <= 2; attempt++) {
    const query = attempt === 1 ? request : { ...request, images: [] };
    try {
      const response = await provider.plan(query, stop);
      const { plan: planned, metadata } = provider.name === 'gemini' ? response : { plan: response };
      for (const [name, count] of Object.entries(metadata?.tokens ?? {})) tokens[name] = (tokens[name] ?? 0) + count;
      const result = validate(planned) ?? planned;
      return { result, attempted: attempt, imageUsed: query.images.length > 0, metadata, tokens };
    } catch (error) {
      if (attempt === 2 || !error.retryable || stop?.aborted) throw error;
      await wait(1200, undefined, { signal: stop });
    }
  }
}

module.exports = { EditorialError, geminiProvider, ollamaProvider, templateProvider, editorialPlan, sanitizedEditorialFailure };
