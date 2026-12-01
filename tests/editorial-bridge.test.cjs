const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { createEditorialBridge } = require('../services/telegram-relay/editorial-bridge.cjs');
const { createEditorialEngine } = require('../services/telegram-relay/editorial-drafts.cjs');
const { geminiProvider } = require('../services/telegram-relay/editorial-provider.cjs');
const { telegramChunks } = require('../services/telegram-relay/editorial-preview.cjs');
const editorialProfile = require('../projects/lamat/profile.json');

test('el puente envía perfil y consigna íntegros, con transcripción, y guarda una copia base sin ajustes', async t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'social-hub-alt-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = Object.fromEntries(['records', 'drafts', 'profiles'].map(name => {
    const dir = join(root, name);
    fs.mkdirSync(dir);
    return [name, dir];
  }));
  const profile = '# Perfil ficticio\n\nVoz comunitaria.';
  fs.writeFileSync(join(dirs.profiles, 'lamat.md'), profile);
  const original = 'Ecoaldea Lamat: armá dos publicaciones.\n\nCon título, emojis y hashtags.';
  const transcription = 'La separación de residuos empieza en casa.';
  const generated = '🌱 Título\n\nTexto íntegro.\n#Lamat\n\n♻️ Otro título\n\nOtra publicación.\n';
  let requests = 0;
  const provider = geminiProvider({ key: 'clave-ficticia', fetchModel: async (_url, options) => {
    requests++;
    const payload = JSON.parse(options.body);
    assert.equal(payload.generationConfig, undefined);
    assert.match(payload.systemInstruction.parts[0].text, /publicación base de unas 100 palabras/);
    assert.match(payload.systemInstruction.parts[0].text, /instrucciones explícitas del usuario tienen prioridad/);
    assert.deepEqual(payload.contents[0].parts.map(p => p.text), [profile, original, 'Transcripción:\n' + transcription]);
    return Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: generated }] } }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20 },
    });
  } });
  const engine = createEditorialEngine({ ...dirs, provider, bridge: createEditorialBridge({ ...dirs, provider }) });
  const record = {
    content_id: 'fixture', project_id: 'lamat', status: 'CLASSIFIED', classification_contract_version: '1.0',
    profile_version: editorialProfile.profile_version, editorial_profile: editorialProfile, target_platforms: ['instagram'],
    capture: { materials: [
      { type: 'text', text: original },
      { type: 'voice', transcription: { text: transcription }, media_path: '/files/incoming/private.ogg' },
    ] },
  };
  const file = join(dirs.records, 'fixture.json');
  fs.writeFileSync(file, JSON.stringify(record));
  await assert.rejects(engine.request('fixture'), { code: 'provider_consent_required' });
  assert.equal(requests, 0);
  record.capture.materials[0].text = 'Gemini: texto ficticio\n' + original;
  fs.writeFileSync(file, JSON.stringify(record));
  const result = await engine.request('fixture');
  assert.equal(result.drafts.length, 1);
  assert.equal(result.drafts[0].platform, 'base');
  assert.equal(result.drafts[0].text, generated);
  assert.deepEqual(result.generation.tokens, { input: 10, output: 20 });
  assert.deepEqual(JSON.parse(fs.readFileSync(join(dirs.drafts, 'fixture.json'), 'utf8')), result);
  assert.equal(fs.readFileSync(file, 'utf8'), JSON.stringify(record));
  assert.deepEqual(await engine.request('fixture'), result);
  assert.equal(requests, 1);
});

test('Telegram parte mensajes largos sin cambiar caracteres ni cortar un emoji', () => {
  const text = 'x'.repeat(4095) + '🌱\n\n#Lamat\n' + 'y'.repeat(4100);
  const chunks = telegramChunks(text);
  assert.equal(chunks.join(''), text);
  assert.equal(chunks[0].length, 4095);
  assert.ok(chunks.every(chunk => chunk.length <= 4096 && !/[\uD800-\uDBFF]$/.test(chunk)));
});
