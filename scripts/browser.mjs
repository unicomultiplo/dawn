// npm run browser -- <args>: agent-browser bound to this checkout's session.
import { spawnSync } from 'node:child_process';
import { root, session } from './checkout.mjs';

const res = spawnSync(`${root}/node_modules/.bin/agent-browser`, ['--session', session, '--session-name', session, ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(res.status ?? 1);
