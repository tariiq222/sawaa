import { matchingSpecialists, specialtyChoices } from './specialist-directory';
import type { PublicEmployeeItem } from '@/services/client/employees';
import type { ClinicEntry } from '@/lib/clinics';

const first: PublicEmployeeItem = {
  id: '1', slug: 'noor', nameAr: 'نُور', nameEn: 'Noor', title: 'استشاري', specialtyAr: 'أخصائي نفسي',
  specialty: 'Psychologist', publicBioAr: null, publicBioEn: null, publicImageUrl: null,
  gender: 'FEMALE', employmentType: 'CONTRACT', isAvailableToday: false, isBookable: true,
  experience: 12, minServicePrice: 28000, serviceIds: ['internal', 's2'],
};
const second = { ...first, id: '2', nameAr: 'عمر', nameEn: 'Omar', specialtyAr: ' اخصائي  نفسي ',
  gender: null, experience: 5, minServicePrice: null, serviceIds: ['s3'] };
const third = { ...first, id: '3', specialtyAr: 'أخصائي اجتماعي', specialty: 'Social worker', minServicePrice: 30000 };
const people = [first, second, third];
const clinics: ClinicEntry[] = [{ id: 'c1', nameAr: 'عيادة', nameEn: null, serviceIds: ['internal'], bookingMode: 'DIRECT',
  directServiceId: 'internal', serviceCount: 0, therapistCount: 2 }];

it('groups equivalent Arabic names and retains one stable specialty across languages', () => {
  const ar = specialtyChoices(people, true);
  expect(ar.map(x => x.label)).toEqual(['أخصائي نفسي', 'أخصائي اجتماعي']);
  expect(specialtyChoices(people, false)[0]).toEqual({ label: 'Psychologist', total: 2, value: ar[0].value });
  expect(matchingSpecialists(people, clinics, '', { specialty: ar[0].value })).toEqual([first, second]);
});

it('combines multilingual search, clinic ID, specialty, years, gender and starting price', () => {
  expect(matchingSpecialists(people, clinics, 'نور   نفسي', {
    clinicId: 'c1', specialty: 'اخصائي نفسي', experience: 10, gender: 'FEMALE', price: 'under300',
  })).toEqual([first]);
  expect(matchingSpecialists(people, clinics, 'omar PSYCH', {})).toEqual([second]);
  expect(matchingSpecialists(people, clinics, '', { clinicId: 'missing' })).toEqual([]);
  expect(matchingSpecialists(people, clinics, '', { clinicId: 'c1' })).toEqual([first, third]);
});

it('does not infer unknown demographic or price data and treats 300 SAR as the upper range', () => {
  expect(matchingSpecialists(people, clinics, '', { gender: 'MALE' })).toEqual([]);
  expect(matchingSpecialists(people, clinics, '', { price: 'from300' })).toEqual([third]);
  expect(matchingSpecialists(people, clinics, '', { price: 'under300' })).toEqual([first]);
  expect(matchingSpecialists(people, clinics, '', {})).toEqual(people);
});
