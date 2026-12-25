import fs from 'node:fs';
import assert from 'node:assert/strict';
import { event, pages } from '../src/config/event.ts';
import { site, base } from '../src/config/deployment.mjs';

const prefix = base.replace(/\/+$/, '');

const docs = pages.map(([slug]) =>
  fs.readFileSync(
    'dist/' + (slug ? slug + '/' : '') + 'index.html',
    'utf8'
  )
);

for (const [i, html] of docs.entries()) {
  assert.equal(
    (html.match(/<h1\b/g) || []).length,
    1,
    pages[i][0]
  );

  assert(html.includes('social-' + i + '.jpg'));

  for (const [, value] of html.matchAll(
    /(?:href|src)="([^"]+)"/g
  )) {
    if (value.startsWith('//')) continue;
    if (!/^[#/]/.test(value)) continue;

    const url = new URL(
      value,
      site + prefix + '/' + pages[i][0]
    );

    assert(
      url.pathname === prefix ||
      url.pathname.startsWith(prefix + '/'),
      'Incorrect base path: ' + value
    );

    const route = url.pathname
      .slice(prefix.length)
      .replace(/^\/+|\/+$/g, '');

    const j = pages.findIndex(([slug]) => slug === route);

    if (j >= 0) {
      if (url.hash) {
        assert(
          docs[j].includes('id="' + url.hash.slice(1) + '"'),
          'Missing anchor: ' + value
        );
      }
    } else {
      assert(
        fs.existsSync('dist/' + route),
        'Missing resource: ' + value
      );
    }
  }

  console.log('PASS', pages[i][1]);
}

assert.equal(event.briefs.length, 10);

console.log('ALL PAGE CHECKS PASSED');
