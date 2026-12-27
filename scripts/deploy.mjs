// Builds the website and publishes it: the folder "dist" becomes a new commit on the branch gh-pages, which GitHub Pages shows.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), DIST = join(ROOT, 'dist');
const git = (args, env = {}) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const known = git(['ls-remote', 'origin', 'refs/heads/gh-pages']).split('\t')[0];
if (known) git(['fetch', '--quiet', 'origin', 'gh-pages']);

// A separate list of files, so your own work and your own branch stay untouched.
const index = join(git(['rev-parse', '--absolute-git-dir']), 'index-pages');
rmSync(index, { force: true });
const pages = { GIT_INDEX_FILE: index };
git([`--work-tree=${DIST}`, 'add', '--all', '--force', '.'], pages);
const tree = git(['write-tree'], pages);
rmSync(index, { force: true });
if (known && git(['rev-parse', `${known}^{tree}`]) === tree) console.log('Nothing new to publish.');
else {
  const commit = git(['commit-tree', tree, ...(known ? ['-p', known] : []), '-m', `Publish ${git(['rev-parse', '--short', 'HEAD'])}`]);
  git(['push', '--quiet', 'origin', `${commit}:refs/heads/gh-pages`]);
  console.log('Published. GitHub Pages shows it in a minute or two.');
}
