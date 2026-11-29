const { spawnSync } = require('node:child_process');
const workflow = require('../workflows/SH-03-borradores-editoriales.json');

// Reuse the published SH-01 credential reference within n8n.
// The credential value and unsanitized workflow exports never leave the container.
const prepare = `
  const fs = require('node:fs');
  const { join } = require('node:path');
  const { spawnSync } = require('node:child_process');
  const draft = ${JSON.stringify(workflow)};
  const dir = fs.mkdtempSync('/dev/shm/sh-editorial-');
  function cli(args) {
    const result = spawnSync('n8n', args, { encoding: 'utf8', timeout: 90000 });
    if (result.status !== 0) throw Error('n8n_cli_failed');
    return result.stdout;
  }
  try {
    const list = cli(['list:workflow']);
    if (list.split(/\\r?\\n/).some(row => row.split('|')[1]?.startsWith('SH-03 - '))) {
      throw Error('sh03_already_exists');
    }
    const active = cli(['list:workflow', '--active=true']);
    const [entry, ...duplicates] = active.split(/\\r?\\n/).filter(row => row.split('|')[1] === 'SH-01 - Entrada por Telegram Relay');
    if (!entry || duplicates.length) throw Error('sh01_not_unique');
    const source = join(dir, 'source.json');
    cli(['export:workflow', '--published', '--id', entry.split('|')[0], '--output', source]);
    const [published] = JSON.parse(fs.readFileSync(source, 'utf8'));
    const credential = published.nodes.find(node => node.parameters?.path === 'social-hub/telegram-intake')?.credentials?.httpHeaderAuth;
    if (!credential?.id || !credential?.name) throw Error('internal_credential_missing');
    draft.id = 'SocialHubMainEditorial03';
    for (const node of draft.nodes) node.credentials = { httpHeaderAuth: credential };
    const output = join(dir, 'draft.json');
    fs.writeFileSync(output, JSON.stringify([draft]), { mode: 0o600 });
    cli(['import:workflow', '--activeState=false', '--input', output]);
    console.log('SH-03 importado como borrador con la credencial interna existente');
  } catch (error) {
    console.error('Preparacion SH-03 fallida: ' + (/^[a-z0-9_]+$/.test(error.message) ? error.message : 'invalid_workflow'));
    process.exitCode = 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
`;

const run = spawnSync('docker', ['exec', '-i', 'social-hub-n8n', 'node', '-'], {
  input: prepare, encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'], timeout: 220000,
});
process.exitCode = run.status ?? 1;
