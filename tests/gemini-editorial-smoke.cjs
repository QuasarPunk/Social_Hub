// Execute inside the development relay. Fixtures and drafts live only in tmpfs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { createEditorialEngine } = require('/app/editorial-drafts.cjs');
const { geminiProvider } = require('/app/editorial-provider.cjs');

async function main() {
  const key = fs.readFileSync('/run/secrets/gemini_api_key', 'utf8').trim();
  const provider = geminiProvider({ key, model: process.env.EDITORIAL_MODEL });
  const profile = JSON.parse(fs.readFileSync('/projects/quasarpunk/profile.json', 'utf8'));
  const root = fs.mkdtempSync('/dev/shm/sh-gemini-');
  try {
    const dirs = Object.fromEntries(['records', 'drafts', 'incoming'].map(name => {
      const dir = join(root, name);
      fs.mkdirSync(dir);
      return [name, dir];
    }));
    const engine = createEditorialEngine({ ...dirs, provider });
    const fixtures = {
      documental: [
        { type: 'text', text: 'El circuito de prueba conectó un pulsador entre el pin 2 de Arduino y GND con INPUT_PULLUP.' },
        { type: 'voice', transcription: { text: 'El pin se leyó HIGH con el pulsador suelto y LOW al presionarlo.' } },
      ],
      generativo: [{ type: 'text', text: 'Escribí una publicación sobre cómo leer un pulsador con Arduino y manejar el rebote de contactos.' }],
      mixto: [
        { type: 'text', text: 'Escribí una publicación sobre el rebote de contactos en pulsadores con Arduino.' },
        { type: 'voice', transcription: { text: 'La simulación ficticia de una pulsación registró tres cambios de nivel en 8 ms.' } },
      ],
    };
    const modes = process.argv.includes('--voice-only') ? ['documental'] : Object.keys(fixtures);
    for (const mode of modes) {
      const materials = fixtures[mode];
      const id = 'fixture-' + mode;
      const record = {
        content_id: id, status: 'CLASSIFIED', classification_contract_version: '1.0',
        project_id: profile.project_id, profile_version: profile.profile_version, editorial_profile: profile,
        target_platforms: ['instagram', 'facebook'],
        capture: { materials: [
          { type: 'text', text: 'Gemini: texto ficticio\nInstrucciones: sin hashtags; sin emojis' }, ...materials,
        ] },
      };
      const path = join(dirs.records, id + '.json');
      const original = JSON.stringify(record);
      fs.writeFileSync(path, original);
      const result = await engine.request(id);
      assert.equal(result.status, 'DRAFT');
      assert.equal(result.generation.provider, 'gemini');
      assert.equal(result.generation.provenance, 'model');
      assert.equal(result.generation.mode, mode);
      assert.deepEqual(result.drafts.map(item => item.platform), ['instagram', 'facebook']);
      assert.notEqual(result.drafts[0].text, result.drafts[1].text);
      assert.ok(result.drafts.every(item => item.hashtags.length === 0 && !item.text.includes('#')));
      if (mode === 'documental') {
        assert.ok(result.drafts.every(item => /\bHIGH\b/.test(item.text) && /\bLOW\b/.test(item.text)),
          'El borrador debe conservar los estados aportados solo por la transcripción');
      }
      assert.deepEqual(await engine.request(id), result);
      assert.equal(fs.readFileSync(path, 'utf8'), original);
      console.log(JSON.stringify({ generation: result.generation, warnings: result.warnings, drafts: result.drafts }, null, 2));
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error('Smoke Gemini falló: ' + (error.code ?? error.name) + (error.reason ? ' ' + error.reason : ''));
  process.exitCode = 1;
});
