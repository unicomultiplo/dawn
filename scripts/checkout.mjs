// Per-checkout identity (port, browser session, remote theme name), so several
// git worktrees can run side by side. `node scripts/checkout.mjs` prints it as JSON.
import { execFileSync } from 'node:child_process';
import { basename, dirname } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

export const root = git('rev-parse', '--show-toplevel');
export const mainRoot = dirname(git('rev-parse', '--path-format=absolute', '--git-common-dir'));
export const isMain = root === mainRoot;
export const name = isMain ? 'main' : basename(root);

export function portFor(checkoutName) {
  if (checkoutName === 'main') return 9292;
  let h = 0;
  for (const ch of checkoutName) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 9300 + (h % 600);
}

export const port = portFor(name);
export const session = isMain ? 'uem' : `uem-${name}`;
export const baseUrl = `http://127.0.0.1:${port}`;

// Same invocation as the `shopify` npm script, run from `root`.
export const cliArgs = ['--env-file-if-exists=.env', `${root}/node_modules/@shopify/cli/bin/run.js`];

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify({ root, mainRoot, isMain, name, port, session, baseUrl }, null, 2));
}
