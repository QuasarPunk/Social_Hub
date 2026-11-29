const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { geminiProvider } = require('../services/telegram-relay/editorial-provider.cjs');
const { createEditorialEngine } = require('../services/telegram-relay/editorial-drafts.cjs');
const profile = require('../projects/quasarpunk/profile.json');

test('Gemini usa JSON estructurado y preserva la copia con procedencia y tokens', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'sh-gemini-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = Object.fromEntries(['records', 'incoming', 'drafts'].map(name => {
    const dir = join(root, name);
    fs.mkdirSync(dir);
    return [name, dir];
  }));
  const copy = 'Probá un pulsador entre el pin digital y GND. Con INPUT_PULLUP, Arduino lee HIGH en reposo y LOW al presionarlo.';
  let calls = 0;
  const provider = geminiProvider({ key: 'fixture-key', fetchModel: async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    assert.match(url, /gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'fixture-key');
    assert.equal(options.redirect, 'error');
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    const fragments = body.generationConfig.responseJsonSchema.properties.destinations.properties.instagram.properties.fragments;
    assert.equal(fragments.maxItems, 0);
    assert.equal(fragments.uniqueItems, undefined);
    assert.equal(fragments.items.enum, undefined);
    assert.equal(body.contents[0].parts.length, 1);
    assert.doesNotMatch(options.body, /Gemini: texto ficticio|fixture-key|caption privado|fixture\.jpg/);
    return Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts: [
        { thought: true, text: 'interno' },
        { text: JSON.stringify({ destinations: { instagram: { copy, fragments: [] } }, visual: 'sin determinar' }) },
      ] } }],
      modelVersion: 'gemini-3.5-flash-lite-001',
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 25, totalTokenCount: 125 },
    });
  } });
  const engine = createEditorialEngine({ ...dirs, provider, vision: true });
  const record = {
    content_id: 'fake-gemini', status: 'CLASSIFIED', classification_contract_version: '1.0',
    project_id: profile.project_id, profile_version: profile.profile_version, editorial_profile: profile,
    target_platforms: ['instagram'],
    capture: { materials: [
      { type: 'text', text: 'Escribí una publicación sobre pulsadores y Arduino.' },
      { type: 'photo', text: 'caption privado', media_path: '/files/incoming/fixture.jpg' },
    ] },
  };
  const path = join(dirs.records, 'fake-gemini.json');
  fs.writeFileSync(path, JSON.stringify(record));
  await assert.rejects(engine.request(record.content_id), { code: 'provider_consent_required' });
  assert.equal(calls, 0);
  record.capture.materials[0].text += '\nGemini: texto ficticio\nInstrucciones: sin hashtags; sin emojis';
  const original = JSON.stringify(record);
  fs.writeFileSync(path, original);
  const result = await engine.request(record.content_id);
  assert.equal(calls, 1);
  assert.equal(result.status, 'DRAFT');
  assert.equal(result.drafts[0].text, copy);
  assert.deepEqual(result.drafts[0].hashtags, []);
  assert.equal(result.drafts[0].media.length, 1);
  assert.equal(result.generation.model, 'gemini-3.5-flash-lite-001');
  assert.equal(result.generation.provider, 'gemini');
  assert.equal(result.generation.mode, 'generativo');
  assert.equal(result.generation.provenance, 'model');
  assert.deepEqual(result.generation.tokens, { input: 100, output: 25, total: 125 });
  assert.deepEqual(await engine.request(record.content_id), result);
  assert.equal(calls, 1);
  assert.equal(fs.readFileSync(path, 'utf8'), original);
});

test('Gemini distingue autenticación, cuota y disponibilidad sin propagar el cuerpo', async () => {
  for (const [status, code, retryable] of [
    [401, 'provider_auth', false], [403, 'provider_auth', false], [429, 'provider_quota', false],
    [404, 'provider_unavailable', false], [503, 'provider_unavailable', true],
  ]) {
    const provider = geminiProvider({ key: 'fixture-key',
      fetchModel: async () => new Response('privado', { status }) });
    await assert.rejects(provider.plan({ system: '', input: {}, schema: {} }), { code, retryable, message: code });
  }
  const invalid = geminiProvider({ key: 'fixture-key', fetchModel: async () =>
    Response.json({ error: { details: [{ reason: 'API_KEY_INVALID' }] } }, { status: 400 }) });
  await assert.rejects(invalid.check(), { code: 'provider_auth' });
});
