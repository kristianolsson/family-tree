// Run after `vite build`. Copies the SPA shell (404.html) to index.html and
// writes person/<id>/index.html for every person, so plain static hosts
// (nginx, FTP) can load `/` and deep links without any rewrite rules. The
// app's client router takes over once the shell loads.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The shell names this build's hashed files, so it changes with every build.
// A person page instead fetches the current index.html and becomes it (the
// URL stays), so these thousands of files never change and are uploaded once.
// Editing this text means everyone has to upload all of them again.
function personPage(base) {
  const shellUrl = JSON.stringify(`${base}/index.html`);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow, noarchive, noai, noimageai" />
    <title>Family Tree</title>
  </head>
  <body>
    <script>
      fetch(${shellUrl}, { cache: 'no-cache' })
        .then((response) => {
          if (!response.ok) throw new Error(response.status);
          return response.text();
        })
        .then((html) => {
          document.open();
          document.write(html);
          document.close();
        })
        .catch(() => {
          document.body.textContent = 'The page could not be loaded. Check your connection and reload.';
        });
    </script>
  </body>
</html>
`;
}

// The subfolder the site was built for, as SvelteKit wrote it in the shell.
function basePath(shell) {
  const match = /\bbase: ("[^"]*")/.exec(shell);
  if (!match) throw new Error('post-build: no base path found in 404.html');
  return JSON.parse(match[1]);
}

export function postBuild(buildDir = 'build') {
  const shell = join(buildDir, '404.html');
  copyFileSync(shell, join(buildDir, 'index.html'));

  const peopleFile = join(buildDir, 'data', 'people.json');
  if (!existsSync(peopleFile)) return 1;
  const people = JSON.parse(readFileSync(peopleFile, 'utf8'));
  const page = personPage(basePath(readFileSync(shell, 'utf8')));
  for (const { id } of people) {
    const dir = join(buildDir, 'person', String(id));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), page);
  }
  return people.length + 1;
}

if (import.meta.url === `file://${process.argv[1]}`) postBuild();
