/** Unscoped discovery switches tabs. Service-specific booking stays on the stack. */
export const directoryRoutes = {
  CLINICS: { guest: '/(guest)/clinics-tab', client: '/(client)/(tabs)/clinics-tab' },
  SPECIALISTS: { guest: '/(guest)/specialists-tab', client: '/(client)/(tabs)/specialists-tab' },
  PACKAGES: { guest: '/(guest)/packages-tab', client: '/(client)/(tabs)/packages-tab' },
  PROGRAMS: { guest: '/public-list/programs', client: '/(client)/groups' },
} as const;

export function directoryHref(kind: keyof typeof directoryRoutes, signedIn: boolean) {
  return directoryRoutes[kind][signedIn ? 'client' : 'guest'];
}
