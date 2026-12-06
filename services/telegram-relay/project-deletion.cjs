const { readdirSync, readFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { atomicWrite } = require('./editorial.cjs');

function entries(directory) {
  if (!directory) return [];
  try {
    return readdirSync(directory, { withFileTypes: true }).filter(file => file.isFile() && file.name.endsWith('.json'))
      .map(file => {
        const path = join(directory, file.name);
        return { path, data: JSON.parse(readFileSync(path, 'utf8')) };
      }).filter(({ data }) => data && typeof data === 'object');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return [];
  }
}
const write = (path, data) => atomicWrite(path, JSON.stringify(data, null, 2) + '\n');
const remove = path => rmSync(path, { force: true });
const media = record => [record.media_path, ...(record.capture?.materials ?? []).map(item => item.media_path)]
  .map(path => /^\/files\/incoming\/([\w.-]+)$/.exec(path ?? '')?.[1]).filter(name => name && !['.', '..'].includes(name));

function purgeProject(id, { records, incoming, sessions, drafts, conversations, references, profiles, destinations, connectionSessions }) {
  const paths = entries(records);
  const owned = paths.filter(({ data }) => data.project_id === id || data.project === id);
  const remaining = paths.filter(row => !owned.includes(row));
  const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value);
  const ids = new Set(owned.map(({ data }) => data.content_id).filter(validId));
  for (const directory of drafts) {
    for (const { data } of entries(directory)) {
      if (data.project_id === id && validId(data.content_id)) ids.add(data.content_id);
    }
  }
  const sessionRows = entries(sessions);
  const retained = new Set([
    ...remaining.flatMap(({ data }) => media(data)),
    ...sessionRows.flatMap(({ data }) => Object.entries(data.sessions ?? {}).filter(([key]) => !ids.has(key))
      .flatMap(([, value]) => media({ capture: value }))),
  ]);
  for (const name of new Set(owned.flatMap(({ data }) => media(data)))) {
    if (!retained.has(name)) remove(join(incoming, name));
  }
  for (const { path, data } of sessionRows) {
    const keys = Object.keys(data.sessions ?? {}).filter(key => ids.has(key));
    if (!keys.length) continue;
    for (const key of keys) {
      for (const item of data.sessions[key].materials ?? []) {
        if (Number.isSafeInteger(item.message_id) && data.updates) data.updates[item.message_id] = { sent: true };
      }
    }
    for (const [message, update] of Object.entries(data.updates ?? {})) {
      if (ids.has(update.capture_id)) data.updates[message] = { sent: true };
    }
    for (const key of keys) delete data.sessions[key];
    if (ids.has(data.active)) data.active = null;
    write(path, data);
  }
  for (const directory of drafts) {
    for (const { path, data } of entries(directory)) {
      if (ids.has(data.content_id)) remove(path);
    }
  }
  for (const { path, data } of [...entries(conversations), ...entries(connectionSessions)]) {
    if (data.project === id) remove(path);
  }
  for (const { path, data } of entries(references)) {
    if (data.project !== id) continue;
    if (/^[a-f0-9]{16}$/.test(data.content_id)) remove(join(references, data.content_id + '.bin'));
    remove(path);
  }
  for (const { path, data } of remaining) {
    const options = data.clarification?.options;
    if (options?.some(option => option.project_id === id)) {
      data.clarification.options = options.filter(option => option.project_id !== id);
      write(path, data);
    }
  }
  if (profiles) remove(join(profiles, id + '.md'));
  if (destinations) {
    let rows;
    try { rows = JSON.parse(readFileSync(destinations, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (rows?.some(row => row?.project_id === id)) write(destinations, rows.filter(row => row?.project_id !== id));
  }
  for (const { path } of owned) remove(path);
}

module.exports = { purgeProject };
