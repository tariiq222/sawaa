import { useMemo } from 'react';
import { useGroupSessions, usePackageFamilies, usePublicCatalog, useTherapists } from '@/hooks/queries';
import { useDir } from '@/hooks/useDir';
import { getAssessmentServices } from '@/lib/assessment-services';
import { buildDirectoryResults } from '@/lib/home-directory';
import { deriveClinics } from '@/lib/clinics';

export type SearchMode = 'all' | 'service' | 'assessment';

/** The public catalog and practitioners already supply the clinic selector.
 * Only build the full result set when search is open. */
export function useDirectoryContent(mode: SearchMode | null) {
  const { locale } = useDir();
  const catalog = usePublicCatalog();
  const therapists = useTherapists();
  const packages = usePackageFamilies();
  const programs = useGroupSessions();
  const queries = [catalog, therapists, programs, packages];
  const content = useMemo(() => {
    const people = therapists.data ?? [];
    const clinics = catalog.data ? deriveClinics(catalog.data, people) : [];
    const offered = new Set(people.flatMap(person => person.serviceIds));
    const ids = new Set(getAssessmentServices(catalog.data).filter(s => offered.has(s.id)).map(s => s.id));
    const results = mode ? buildDirectoryResults({
      clinics, catalog: catalog.data ?? { departments: [], categories: [], services: [] },
      therapists: people, packages: packages.data ?? [], programs: programs.data ?? [], locale,
    }) : [];
    return {
      results: mode === 'assessment' ? results.filter(item => item.kind === 'service' && ids.has(item.id)) : results,
      hasAssessments: ids.size > 0,
      clinics,
    };
  }, [catalog.data, locale, mode, packages.data, programs.data, therapists.data]);

  return {
    ...content, queries, therapists,
    packagesEmpty: packages.isSuccess && !packages.data.length,
    sources: mode === 'all' ? queries : [catalog, therapists],
    showPrograms: programs.isError || programs.data?.some(item => item.isPublic !== false),
    showAssessments: catalog.isError || therapists.isError || content.hasAssessments,
    startWithSpecialist: catalog.isSuccess && therapists.isSuccess && !content.clinics.length && Boolean(therapists.data?.length),
  };
}
