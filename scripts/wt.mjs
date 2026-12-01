// npm run wt -- new <name> | init | rm <name> | list
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, symlinkSync, lstatSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { root, mainRoot, portFor } from './checkout.mjs';

const [cmd = 'init', arg] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', cwd: mainRoot }).trim();

function worktrees() {
  return git('worktree', 'list', '--porcelain')
    .split('\n\n')
    .map((block) => {
      const f = Object.fromEntries(block.split('\n').map((l) => [l.split(' ')[0], l.slice(l.indexOf(' ') + 1)]));
      return { path: f.worktree, branch: (f.branch ?? '').replace('refs/heads/', '') };
    })
    .filter((w) => w.path && w.path !== mainRoot);
}

function init(dir = root) {
  if (dir === mainRoot) return;
  for (const f of ['node_modules', '.env']) {
    const src = `${mainRoot}/${f}`;
    const dst = `${dir}/${f}`;
    const present = (() => { try { return !!lstatSync(dst); } catch { return false; } })();
    if (existsSync(src) && !present) symlinkSync(src, dst);
  }
}

if (cmd === 'init') {
  init();
} else if (cmd === 'new') {
  if (!arg) throw new Error('usage: npm run wt -- new <name>');
  const path = resolve(mainRoot, '..', 'shopify-theme.worktrees', arg);
  git('fetch', 'origin', 'main');
  git('worktree', 'add', '-b', arg, path, 'origin/main');
  init(path);
  console.log(`path: ${path}\nport: ${portFor(arg)}\nurl:  http://127.0.0.1:${portFor(arg)}`);
} else if (cmd === 'rm') {
  const wt = worktrees().find((w) => basename(w.path) === arg);
  if (!wt) throw new Error(`no worktree named "${arg}"`);
  spawnSync(`${mainRoot}/node_modules/.bin/agent-browser`, ['--session-name', `uem-${arg}`, 'close'], { stdio: 'ignore' });
  git('worktree', 'remove', wt.path);
  console.log(`removed ${wt.path} (branch ${wt.branch} kept)`);
} else if (cmd === 'list') {
  for (const w of worktrees()) console.log(`${basename(w.path)}\t${portFor(basename(w.path))}\t${w.branch}\t${w.path}`);
} else {
  throw new Error(`unknown command "${cmd}"`);
}
