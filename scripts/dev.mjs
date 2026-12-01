// npm run dev: preview server for THIS checkout, on its own hidden development theme.
import { spawn, spawnSync } from 'node:child_process';
import { connect } from 'node:net';
import { root, name, port, cliArgs } from './checkout.mjs';

const busy = await new Promise((done) => {
  const s = connect(port, '127.0.0.1');
  s.on('connect', () => (s.destroy(), done(true)));
  s.on('error', () => done(false));
});
if (busy) {
  console.error(`Port ${port} is already listening; another checkout's server may own it.`);
  process.exit(1);
}

// One development theme per checkout: the CLI's default dev theme is one per machine, so
// worktrees would overwrite each other. Dev themes are hidden and expire after ~7 days idle.
console.log(`Syncing development theme "${name}" (first run uploads the whole theme)...`);
const push = spawnSync('node', [...cliArgs, 'theme', 'push', '-e', 'production', '-d', '-c', name, '--json'], {
  cwd: root,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
});
const json = (push.stdout ?? '').split('\n').filter((l) => l.startsWith('{')).pop();
const theme = json && JSON.parse(json).theme;
if (!theme) {
  console.error(push.stdout);
  process.exit(push.status || 1);
}

// `theme dev --theme` skips the live-theme confirmation when stdout is not a TTY.
if (theme.role !== 'development') {
  console.error(`Refusing to run: theme "${theme.name}" (${theme.id}) has role "${theme.role}", not development.`);
  process.exit(1);
}

const child = spawn('node', [...cliArgs, 'theme', 'dev', '-e', 'production', '--theme', String(theme.id), '--port', String(port), ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});
child.on('exit', (code) => process.exit(code ?? 1));
