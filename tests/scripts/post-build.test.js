import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { postBuild } from '../../scripts/post-build.mjs';

function build(shell) {
  const dir = mkdtempSync(join(tmpdir(), 'build-'));
  mkdirSync(join(dir, 'data'));
  writeFileSync(join(dir, '404.html'), shell);
  writeFileSync(join(dir, 'data', 'people.json'), JSON.stringify([{ id: 'P1' }, { id: 'P2' }]));
  postBuild(dir);
  return (path) => readFileSync(join(dir, path), 'utf8');
}

describe('post-build', () => {
  it('copies the shell to index.html and gives every person a page', () => {
    const read = build('<html>shell { base: "" }</html>');
    expect(read('index.html')).toBe('<html>shell { base: "" }</html>');
    expect(read('person/P1/index.html')).toContain('fetch("/index.html"');
    expect(read('person/P2/index.html')).toBe(read('person/P1/index.html'));
  });
  it('writes the same person page whatever the build, so it need not be uploaded again', () => {
    const one = build('{ base: "/tree" } start.AAA.js');
    const two = build('{ base: "/tree" } start.BBB.js');
    expect(one('person/P1/index.html')).toBe(two('person/P1/index.html'));
    expect(one('person/P1/index.html')).toContain('fetch("/tree/index.html"');
  });
  it('fails loudly if the base path is missing from the shell', () => {
    expect(() => build('<html></html>')).toThrow(/base path/);
  });
});
