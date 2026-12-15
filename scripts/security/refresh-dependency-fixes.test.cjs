'use strict';

const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {test} = require('node:test');

const rootRequire = createRequire(path.resolve(__dirname, '../../package.json'));
const busboyRequire = createRequire(rootRequire.resolve('@fastify/busboy/package.json'));

test('multipart headers named after prototype properties do not crash the installed parser', () => {
  const HeaderParser = busboyRequire('./deps/dicer/lib/HeaderParser');
  for (const name of ['__proto__', 'constructor', 'toString']) {
    const parser = new HeaderParser();
    let headers;
    parser.on('header', value => { headers = value; });
    assert.doesNotThrow(() => parser.push(Buffer.from(`${name}: safe\r\nContent-Type: text/plain\r\n\r\n`)));
    assert.deepEqual(headers[name.toLowerCase()], ['safe']);
    assert.deepEqual(headers['content-type'], ['text/plain']);
  }
});

test('a 252-byte multipart boundary cannot stall the parser on unmatched input', () => {
  const code = `
    const Busboy = require(${JSON.stringify(rootRequire.resolve('@fastify/busboy'))});
    const parser = new Busboy({headers: {'content-type': 'multipart/form-data; boundary=' + 'a'.repeat(252)}});
    parser.on('error', () => {});
    parser.end(Buffer.from('b'.repeat(1024)));
  `;
  const result = spawnSync(process.execPath, ['-e', code], {timeout: 2000, encoding: 'utf8'});
  assert.equal(result.error, undefined, `multipart parser stalled: ${result.error}`);
  assert.equal(result.status, 0, result.stderr);
});

test('legitimate multipart fields survive every two-chunk boundary', async () => {
  const Busboy = rootRequire('@fastify/busboy');
  const body = Buffer.from('--test-boundary\r\nContent-Disposition: form-data; name="field"\r\n\r\nhello\r\n--test-boundary--\r\n');
  for (let split = 1; split < body.length; split++) {
    const parser = new Busboy({headers: {'content-type': 'multipart/form-data; boundary=test-boundary'}});
    const fields = [];
    parser.on('field', (name, value) => fields.push({name, value}));
    await new Promise((resolve, reject) => {
      parser.on('finish', resolve);
      parser.on('error', reject);
      parser.write(body.subarray(0, split));
      parser.end(body.subarray(split));
    });
    assert.deepEqual(fields, [{name: 'field', value: 'hello'}], `split at byte ${split}`);
  }
});

const installs = [['root', rootRequire]];
if (process.env.SAWAA_INCLUDE_MOBILE_DEPENDENCIES === '1') {
  const mobileRequire = createRequire(path.resolve(__dirname, '../../apps/mobile/package.json'));
  // Resolve through an installed mobile dependency so Node cannot fall back to root's hoist.
  installs.push(['mobile', createRequire(mobileRequire.resolve('expo/package.json'))]);
}

function directAst(depth) {
  const root = {type: 'root', nodes: []};
  let node = root;
  for (let i = 0; i < depth; i++) {
    const child = {type: 'paren', nodes: [], parent: node};
    node.nodes.push(child);
    node = child;
  }
  node.nodes.push({type: 'text', value: 'x', parent: node});
  return root;
}

for (const [installation, requireFrom] of installs) {
  const braces = requireFrom('braces');
  for (const [label, open, close] of [['braces', '{', '}'], ['parentheses', '(', ')'], ['mixed', '{(', ')}']]) {
    for (const method of ['parse', 'compile', 'expand', 'stringify']) {
      test(`${installation} ${method} rejects deeply nested ${label} with a controlled depth error`, () => {
        const depth = label === 'mixed' ? 2200 : 4400;
        const pattern = open.repeat(depth) + 'x' + close.repeat(depth);
        assert.throws(() => braces[method](pattern), /exceeds max depth/);
      });
    }
  }
  for (const method of ['compile', 'expand', 'stringify']) {
    test(`${installation} ${method} also bounds caller-provided ASTs and cannot disable the cap`, () => {
      for (const maxDepth of [100000, Infinity, NaN]) {
        assert.throws(() => braces[method](directAst(4400), {maxDepth}), /exceeds max depth/);
      }
      assert.equal(braces[method](directAst(10)).toString(), 'x');
      assert.equal(braces[method](directAst(100)).toString(), 'x');
      assert.throws(() => braces[method](directAst(101)), /exceeds max depth/);
      const subtree = directAst(100).nodes[0];
      delete subtree.parent;
      assert.equal(braces[method](subtree).toString(), 'x');
      assert.throws(() => braces[method](directAst(101).nodes[0]), /exceeds max depth/);
    });
  }
  test(`${installation} parsing bounds combined nesting at the boundary and respects smaller limits`, () => {
    const atLimit = '{'.repeat(100) + 'x' + '}'.repeat(100);
    assert.doesNotThrow(() => braces.parse(atLimit));
    assert.throws(() => braces.parse('{' + atLimit + '}'), /exceeds max depth/);
    assert.throws(() => braces.parse('{(x)}', {maxDepth: 1}), /exceeds max depth/);
    assert.doesNotThrow(() => braces.parse('{(x)}', {maxDepth: 2}));
  });
  test(`${installation} expansion bounds invalid, dollar and range AST stringify fallbacks`, () => {
    for (const flag of ['invalid', 'dollar', 'ranges']) {
      const ast = directAst(4400);
      ast.nodes[0][flag] = flag === 'ranges' ? 1 : true;
      assert.throws(() => braces.expand(ast), /exceeds max depth/);
      for (const maxDepth of [2, 100]) {
        const nested = directAst(maxDepth + 1);
        let fallback = nested;
        for (let depth = 0; depth < maxDepth; depth++) fallback = fallback.nodes[0];
        fallback[flag] = flag === 'ranges' ? 1 : true;
        assert.throws(() => braces.expand(nested, {maxDepth}), /exceeds max depth/);
      }
    }
  });
  test(`${installation} ordinary ranges, alternatives, escaping and globs retain their output`, () => {
    assert.deepEqual(braces.expand('file-{1..3}.{js,ts}'), ['file-1.js', 'file-1.ts', 'file-2.js', 'file-2.ts', 'file-3.js', 'file-3.ts']);
    assert.equal(braces.compile('src/{app,{lib,test}}/*.ts'), 'src/(app|(lib|test))/*.ts');
    assert.equal(braces.stringify('{a,b}'), '{a,b}');
    assert.deepEqual(braces.expand('{a,a,,b}', {nodupes: true, noempty: true}), ['a', 'b']);
    for (const literal of ['\\{'.repeat(110) + 'x', '"' + '{'.repeat(110) + '"', '[' + '{'.repeat(110) + ']']) {
      assert.doesNotThrow(() => braces.compile(literal));
    }
    assert.equal(braces.compile('a{b'), 'a{b');
    assert.equal(braces.stringify(braces.parse('a{b'), {escapeInvalid: true}), 'a{b');
  });
}

test('Solid consumes the approved Seroval floor and can serialize a resource', () => {
  const devtools = createRequire(rootRequire.resolve('@tanstack/query-devtools'));
  const solid = createRequire(devtools.resolve('solid-js/web'));
  assert.ok(rootRequire('semver').gte(solid('seroval/package.json').version, '1.8.2'));
  const {serialize, deserialize} = solid('seroval');
  const value = {language: 'العربية', entries: new Map([['key', 42]])};
  assert.deepEqual(deserialize(serialize(value)), value);
  const {renderToString, ssr} = devtools('solid-js/web');
  assert.equal(renderToString(() => ssr('<p>ok</p>')), '<p>ok</p>');
});

test('Jest and the archive utilities can synchronously expand file names', () => {
  for (const owner of ['jest-config', 'jest-runtime', '@jest/reporters', 'archiver-utils']) {
    const consumer = createRequire(rootRequire.resolve(owner));
    const mod = consumer('glob');
    const glob = owner === 'jest-runtime' || owner === '@jest/reporters'
      ? (mod.__esModule ? mod.default : mod) : mod;
    assert.ok(rootRequire('semver').gte(consumer('glob/package.json').version, '14.0.6'), owner);
    assert.deepEqual(glob.sync('{dependency-fixes,refresh-dependency-fixes}.test.cjs', {cwd: __dirname, ignore: 'refresh-*'}), ['dependency-fixes.test.cjs']);
  }
});

test('ESLint resolves a fixed minimatch with working brace expansion', () => {
  const eslint = createRequire(rootRequire.resolve('eslint'));
  const {Minimatch, braceExpand} = eslint('minimatch');
  assert.ok(rootRequire('semver').gte(eslint('minimatch/package.json').version, '11.0.10'));
  assert.deepEqual(braceExpand('a.{ts,tsx}'), ['a.ts', 'a.tsx']);
  const match = new Minimatch('src/**/*.{ts,tsx}');
  assert.equal(match.match('src/module/a.tsx'), true);
  assert.equal(match.match('src/module/a.js'), false);
});

for (const mode of ['require', 'import']) {
  test(`MinIO ${mode} notification poller decodes split JSONL records`, {timeout: 5000}, async () => {
    const {Readable} = require('node:stream');
    const {once} = require('node:events');
    const {NotificationPoller} = mode === 'require'
      ? rootRequire('minio/dist/main/notification.js')
      : await import('minio/dist/esm/notification.mjs');
    const record = {eventName: 's3:ObjectCreated:Put', label: 'تجربة'};
    const bytes = Buffer.from(JSON.stringify({Records: [record]}) + '\n');
    const split = bytes.indexOf(Buffer.from('ت')) + 1;
    const client = {makeRequestAsync: async () => Readable.from([bytes.subarray(0, split), bytes.subarray(split)])};
    const poller = new NotificationPoller(client, 'test', '', '', ['s3:ObjectCreated:*']);
    const first = once(poller, 'notification');
    poller.once('notification', () => poller.stop());
    poller.start();
    try {
      assert.deepEqual(await first, [record]);
    } finally {
      poller.stop();
    }
  });
}

test('the override register covers the root and mobile manifests without stale pins', () => {
  const {readFileSync} = require('node:fs');
  const root = path.resolve(__dirname, '../..');
  const doc = readFileSync(path.join(root, 'docs/operations/dependency-overrides.md'), 'utf8');
  for (const [section, file] of [[2, 'package.json'], [3, 'apps/mobile/package.json']]) {
    const overrides = JSON.parse(readFileSync(path.join(root, file), 'utf8')).pnpm.overrides;
    const table = doc.split('## ' + section + '. ')[1].split('\n## ')[0];
    const rows = [...table.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|/gm)];
    assert.equal(rows.length, Object.keys(overrides).length, file);
    assert.deepEqual(Object.fromEntries(rows.map(([, key, value]) => [key, value])), overrides, file);
  }
});

if (process.env.SAWAA_INCLUDE_MOBILE_DEPENDENCIES === '1') {
  const mobile = createRequire(path.resolve(__dirname, '../../apps/mobile/package.json'));
  const via = (owner, pkg) => createRequire(owner.resolve(pkg + '/package.json'));
  const minVersion = (owner, pkg, floor) => {
    const actual = owner(pkg + '/package.json').version;
    assert.ok(rootRequire('semver').gte(actual, floor), pkg + ' resolved to ' + actual);
  };

  test('Expo CLI loads its developer plugin schemas with the updated validator', () => {
    const cli = via(via(mobile, 'expo'), '@expo/cli');
    minVersion(cli, 'zod', '4.6.6');
    minVersion(cli, 'node-forge', '1.4.4');
    const {PluginSchema} = cli('./build/src/start/server/DevToolsPlugin.schema.js');
    assert.ok(PluginSchema.safeParse({packageName: 'demo', packageRoot: '/test'}).success);
    assert.equal(PluginSchema.safeParse({packageName: '', packageRoot: '/test'}).success, false);
  });

  test('the SVG selector engine retains class, child and attribute matching', () => {
    const svg = via(mobile, 'react-native-svg');
    const sel = createRequire(svg.resolve('css-select'));
    minVersion(sel, 'css-what', '8.1.0');
    const {parse, stringify} = sel('css-what');
    const selector = 'svg > path.accent[fill="red"]';
    assert.deepEqual(parse(stringify(parse(selector))), parse(selector));
    const pathNode = {type: 'tag', name: 'path', attribs: {class: 'accent', fill: 'red'}, children: []};
    const root = {type: 'tag', name: 'svg', attribs: {}, children: [pathNode]};
    pathNode.parent = root;
    assert.equal(svg('css-select').selectOne(selector, root), pathNode);
  });

  test('React Native codegen and Jest retain sync, callback and promisified glob APIs', async () => {
    const rn = via(mobile, 'react-native');
    const codegen = via(rn, '@react-native/codegen');
    const jestLoader = via(via(via(via(mobile, '@testing-library/react-native'), 'jest'), 'jest-cli'), 'jest-config');
    const {promisify} = require('node:util');
    for (const owner of [rn, codegen, jestLoader]) {
      minVersion(owner, 'glob', '14.0.6');
      const glob = owner('glob');
      const pattern = 'refresh-*.test.cjs';
      const options = {cwd: __dirname};
      const want = ['refresh-dependency-fixes.test.cjs'];
      assert.deepEqual(glob.sync(pattern, options), want);
      assert.deepEqual(await promisify(glob)(pattern, options), want);
      assert.deepEqual(await glob.glob(pattern, options), want);
    }
  });

  test('the app and the Moyasar SDK resolve a patched translation library and independent locales', () => {
    const payment = via(mobile, 'react-native-moyasar-sdk');
    for (const owner of [mobile, payment]) minVersion(owner, 'i18next', '26.3.4');
    const app = mobile('i18next').createInstance();
    const sdk = payment('i18next').createInstance();
    const resources = {ar: {translation: {label: 'مراجعة'}}, en: {translation: {label: 'Review'}}};
    app.init({resources, lng: 'ar', initAsync: false});
    sdk.init({resources, lng: 'en', initAsync: false});
    assert.equal(app.t('label'), 'مراجعة');
    assert.equal(sdk.t('label'), 'Review');
  });
}
