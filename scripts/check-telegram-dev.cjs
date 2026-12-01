// Run inside the development relay. Only fixed diagnostics leave the container.
const { readFileSync } = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');
const { workflowDispatcher } = require('/app/server.cjs');
const { geminiProvider } = require('/app/editorial-provider.cjs');

async function main() {
  const secret = name => readFileSync('/run/secrets/' + name, 'utf8').trim();
  const key = secret('telegram_relay_key');
  const headers = { authorization: 'Bearer ' + key };
  const probe = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(4000) });
  const waitFor = async check => {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (await check().catch(() => false)) return true;
      await delay(1000);
    }
    return false;
  };
  if (!await waitFor(async () => (await probe('http://n8n:5678/healthz/readiness')).ok)) {
    throw Error('n8n_not_ready');
  }
  const intake = process.env.TELEGRAM_WORKFLOW_URL;
  const draft = new URL('/webhook/social-hub/editorial-draft', intake);
  for (const [name, url] of [['sh01', intake], ['sh03', draft]]) {
    if (!await waitFor(async () => (await probe(url, { method: 'POST' })).status === 403)) {
      throw Error(name + '_not_published');
    }
  }
  const chats = new Set(secret('telegram_allowed_chats').split(/\r?\n/).map(Number));
  let fictitiousChat = 1;
  while (chats.has(fictitiousChat)) fictitiousChat++;
  const result = await workflowDispatcher(intake, key)({ update_id: 0, message: {
    message_id: 1, date: 0, text: 'fixture', chat: { id: fictitiousChat }, from: { id: fictitiousChat },
  } });
  if (result?.status !== 'IGNORED') throw Error('sh01_sh02_invalid_response');
  if (!await waitFor(async () => {
    const status = await (await probe('http://127.0.0.1:8080/polling-status', { headers })).json();
    return status.enabled ? status.healthy === true : process.env.TELEGRAM_POLLING !== '1';
  })) throw Error('telegram_polling_not_healthy');
  console.log(process.env.TELEGRAM_POLLING === '1' ? 'Polling efectivo confirmado' : 'Polling deshabilitado');
  if (!(await probe('http://transcriber:8090/health')).ok) throw Error('transcriber_not_ready');
  if (process.env.EDITORIAL_PROVIDER === 'gemini') {
    const profiles = process.env.EDITORIAL_MARKDOWN_DIR;
    if (!profiles || !['lamat', 'quasarpunk'].every(id => {
      try { return readFileSync(profiles + '/' + id + '.md', 'utf8').trim(); } catch { return false; }
    })) throw Error('editorial_markdown_missing');
    await geminiProvider({ key: secret('gemini_api_key'), model: process.env.EDITORIAL_MODEL }).check();
  } else throw Error('editorial_bridge_disabled');
  console.log('n8n, SH-01/02/03, transcriptor y proveedor editorial verificados');
}

main().catch(error => {
  console.error('Chequeo de desarrollo fallido: ' + (/^[a-z0-9_]+$/.test(error.message) ? error.message : 'connection_failed'));
  process.exitCode = 1;
});
