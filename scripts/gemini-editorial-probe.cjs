'use strict';

const { performance } = require('node:perf_hooks');

const model = 'gemini-3.5-flash-lite';
// Fixture de evaluación. Mantener los perfiles, capturas y archivos locales fuera de la solicitud.
const request = {
  systemInstruction: {
    parts: [{
      text: 'Escribí con la voz de QuasarPunk: cultura maker en español rioplatense, didáctica, curiosa y con humor ligero. Priorizá detalles prácticos y precisión técnica.',
    }],
  },
  contents: [{
    role: 'user',
    parts: [{
      text: 'Redactá una publicación para Instagram sobre los botones pulsadores y Arduino. Explicá que con INPUT_PULLUP y un pulsador entre el pin y GND la lectura es HIGH en reposo y LOW al presionar. Podés mencionar el rebote de contactos. Usá entre 80 y 150 palabras, sin hashtags ni emojis. Evitá inventar talleres, protagonistas, fechas, anécdotas o resultados particulares.',
    }],
  }],
  generationConfig: {
    responseMimeType: 'application/json',
    responseJsonSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['instagram'] },
        copy: { type: 'string' },
      },
      required: ['platform', 'copy'],
      additionalProperties: false,
    },
    maxOutputTokens: 1024,
  },
};

async function main() {
  if (process.argv[2] === '--dry-run') {
    console.log(JSON.stringify({ model, request }, null, 2));
    return;
  }

  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('gemini_key_missing');

  const start = performance.now();
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!response.ok) throw new Error(`gemini_http_${response.status}`);

  const result = await response.json();
  const elapsedMs = Math.round(performance.now() - start);
  const candidate = result.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') throw new Error('gemini_incomplete_candidate');

  const json = candidate.content.parts.filter(part => !part.thought).map(part => part.text).join('');
  const post = JSON.parse(json);
  if (post?.platform !== 'instagram' || typeof post.copy !== 'string' ||
      !post.copy.trim() || Object.keys(post).length !== 2) {
    throw new Error('gemini_invalid_schema');
  }

  console.log(JSON.stringify({
    model,
    modelVersion: result.modelVersion ?? null,
    httpStatus: response.status,
    elapsedMs,
    usage: result.usageMetadata ?? null,
    platform: post.platform,
    copy: post.copy,
  }, null, 2));
}

main().catch(error => {
  const code = /^gemini_(key_missing|http_\d{3}|incomplete_candidate|invalid_schema)$/.test(error.message)
    ? error.message
    : 'gemini_request_or_parse_failed';
  console.error(code);
  process.exitCode = 1;
});
