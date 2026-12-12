import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * The tab groups use expo-router's JS `Tabs`, which turns every route file in the
 * group into a tab of the floating bar unless it is hidden (`href: null`). So each
 * route file must be an intended tab, declared in the layout, either as a
 * `{ name: '...' }` entry of the tab list or as a `<Tabs.Screen name="..." />`.
 * Otherwise a stray file (this happened to `(client)/(tabs)/records` and
 * `(client)/(tabs)/chat`) silently shows up as an extra tab. Non-tab screens
 * belong in the parent stack instead.
 */
const appRoot = resolve(__dirname, '../app');
const tabGroups = ['(client)/(tabs)', '(employee)/(tabs)', '(guest)'];

function declaredTriggers(layoutSource: string): string[] {
  const listed = [...layoutSource.matchAll(/\{\s*name:\s*'([^']+)'/g)].map((m) => m[1]);
  const screens = [...layoutSource.matchAll(/<Tabs\.Screen\b[^>]*?\bname="([^"]+)"/g)].map((m) => m[1]);
  return [...new Set([...listed, ...screens])];
}

function routeFiles(groupDir: string): string[] {
  return readdirSync(groupDir, { withFileTypes: true })
    .filter((entry) => entry.name !== '__tests__' && entry.name !== '_layout.tsx')
    .map((entry) => entry.name.replace(/\.tsx?$/, ''));
}

describe.each(tabGroups)('%s native tab routes', (group) => {
  const groupDir = resolve(appRoot, group);
  const layout = readFileSync(resolve(groupDir, '_layout.tsx'), 'utf8');
  // Both visitor groups re-export the same layout. Still compare each folder
  // independently so an extra route in either group fails this guard.
  const source = layout.includes("export { default } from '@/components/features/navigation/VisitorTabs'")
    ? readFileSync(resolve(appRoot, '../components/features/navigation/VisitorTabs.tsx'), 'utf8')
    : layout;
  const triggers = declaredTriggers(source);

  it('declares at least one trigger (guards the parser itself)', () => {
    expect(triggers.length).toBeGreaterThan(0);
  });

  it('has a declared trigger for every route file in the group', () => {
    const unregistered = routeFiles(groupDir).filter((route) => !triggers.includes(route));
    expect(unregistered).toEqual([]);
  });

  it('has a route file for every declared trigger', () => {
    const files = routeFiles(groupDir);
    expect(triggers.filter((name) => !files.includes(name))).toEqual([]);
  });
});
