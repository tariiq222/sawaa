import type { ClinicEntry } from '@/lib/clinics';
import { HALALAS_PER_SAR } from '@/lib/money';
import type { PublicEmployeeItem } from '@/services/client/employees';

export interface SpecialistFilters {
  specialty?: string;
  clinicId?: string;
  gender?: 'FEMALE' | 'MALE';
  experience?: number;
  price?: 'under300' | 'from300';
}

export function searchKey(value?: string | null) {
  return (value ?? '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F]|ـ|\u0670/g, '').replace(/[أإآٱ]/g, 'ا')
    .replace(/[.،,]/g, ' ').replace(/\s+/g, ' ').trim();
}

function specialtyKey(person: PublicEmployeeItem) {
  return searchKey(person.specialtyAr) || searchKey(person.specialty);
}

/** Keep an Arabic/English pair together even when the directory has several English translations. */
export function specialtyChoices(people: PublicEmployeeItem[], rtl: boolean) {
  const groups = new Map<string, { value: string; label: string; total: number }>();
  for (const person of people) {
    const value = specialtyKey(person);
    if (!value || [searchKey(person.nameAr), searchKey(person.nameEn)].includes(value)) continue;
    const ar = person.specialtyAr?.trim();
    const en = person.specialty?.trim();
    const label = ((rtl ? ar : en) || ar || en || '').replace(/\s+/g, ' ');
    const group = groups.get(value);
    if (group) group.total++;
    else groups.set(value, { value, label, total: 1 });
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

export function matchingSpecialists(
  people: PublicEmployeeItem[], clinics: ClinicEntry[], term: string, filters: SpecialistFilters,
) {
  const words = searchKey(term).split(' ').filter(Boolean);
  const clinic = clinics.find(entry => entry.id === filters.clinicId);
  return people.filter(person => {
    if (filters.specialty && specialtyKey(person) !== filters.specialty) return false;
    if (filters.clinicId && !clinic?.serviceIds.some(id => person.serviceIds.includes(id))) return false;
    if (filters.gender && person.gender !== filters.gender) return false;
    if (filters.experience && (person.experience ?? 0) < filters.experience) return false;
    if (filters.price) {
      const price = person.minServicePrice;
      if (price == null || !Number.isFinite(price) || price < 0) return false;
      if ((price < 300 * HALALAS_PER_SAR) !== (filters.price === 'under300')) return false;
    }
    if (!words.length) return true;
    const haystack = [person.nameAr, person.nameEn, person.specialtyAr, person.specialty, person.title]
      .map(searchKey).join(' ');
    return words.every(word => haystack.includes(word));
  });
}
