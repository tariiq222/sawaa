import { ConfigService } from '@nestjs/config';
import { quotedService } from '../../../../../test/fixtures/directory-price.fixture';
import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database';
import { ListPublicEmployeesHandler } from './list-public-employees.handler';
import { GetPublicEmployeeHandler } from './get-public-employee.handler';

const BASE_EMPLOYEE = {
  id: 'e1',
  slug: 'ahmed',
  nameAr: 'أحمد',
  nameEn: 'Ahmed',
  title: null,
  specialty: null,
  specialtyAr: null,
  publicBioAr: null,
  publicBioEn: null,
  publicImageUrl: null,
  gender: 'MALE',
  employmentType: 'FULL_TIME',
};

describe('Public employees handlers', () => {
  let listHandler: ListPublicEmployeesHandler;
  let getHandler: GetPublicEmployeeHandler;
   
  let prisma: any;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        { provide: ConfigService, useValue: new ConfigService({ API_PUBLIC_URL: 'https://api.sawaa.test' }) },
        ListPublicEmployeesHandler,
        GetPublicEmployeeHandler,
        {
          provide: PrismaService,
          useValue: {
            employee: { findMany: jest.fn(), findFirst: jest.fn() },
            rating: {
              groupBy: jest.fn().mockResolvedValue([]),
              aggregate: jest.fn().mockResolvedValue({ _avg: { score: null }, _count: { _all: 0 } }),
            },
            employeeService: { findMany: jest.fn().mockResolvedValue([]) },
            employeeAvailability: { findMany: jest.fn().mockResolvedValue([]) },
            employeeBranch: { findMany: jest.fn().mockResolvedValue([]) },
            service: { findMany: jest.fn().mockResolvedValue([]) },
          },
        },
      ],
    }).compile();

    listHandler = module.get(ListPublicEmployeesHandler);
    getHandler = module.get(GetPublicEmployeeHandler);
    prisma = module.get(PrismaService);
  });

  it('lists only public + active employees', async () => {
    prisma.employee.findMany.mockResolvedValue([BASE_EMPLOYEE]);
    const result = await listHandler.execute();
    expect(result).toHaveLength(1);
    expect(prisma.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isPublic: true, isActive: true } }),
    );
  });

  it('returns single employee by slug', async () => {
    prisma.employee.findFirst.mockResolvedValue(BASE_EMPLOYEE);
    const result = await getHandler.execute('ahmed');
    expect(result.slug).toBe('ahmed');
  });

  it('throws NotFound when slug missing or not public', async () => {
    prisma.employee.findFirst.mockResolvedValue(null);
    await expect(getHandler.execute('missing')).rejects.toThrow(NotFoundException);
  });

  // ─── Filter fields ──────────────────────────────────────────────────────────

  it('includes gender in the returned employee item', async () => {
    prisma.employee.findMany.mockResolvedValue([{ ...BASE_EMPLOYEE, gender: 'FEMALE' }]);
    const [emp] = await listHandler.execute();
    expect(emp.gender).toBe('FEMALE');
  });

  it('includes employmentType in the returned employee item', async () => {
    prisma.employee.findMany.mockResolvedValue([{ ...BASE_EMPLOYEE, employmentType: 'REMOTE' }]);
    const [emp] = await listHandler.execute();
    expect(emp.employmentType).toBe('REMOTE');
  });

  it('computes minServicePrice from linked services', async () => {
    prisma.employee.findMany.mockResolvedValue([BASE_EMPLOYEE]);
    prisma.employeeService.findMany.mockResolvedValue([
      { id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, employeeId: 'e1', serviceId: 's1' },
      { id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, employeeId: 'e1', serviceId: 's2' },
    ]);
    prisma.service.findMany.mockResolvedValue([
      quotedService('s1', 350),
      quotedService('s2', 200),
    ]);
    const [emp] = await listHandler.execute();
    expect(emp.minServicePrice).toBe(200);
  });

  it('sets minServicePrice to null when employee has no services', async () => {
    prisma.employee.findMany.mockResolvedValue([BASE_EMPLOYEE]);
    prisma.employeeService.findMany.mockResolvedValue([]);
    const [emp] = await listHandler.execute();
    expect(emp.minServicePrice).toBeNull();
  });

  it('marks employee as available when they have active availability today', async () => {
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0-6
    prisma.employee.findMany.mockResolvedValue([BASE_EMPLOYEE]);
    prisma.employeeAvailability.findMany.mockResolvedValue([
      { employeeId: 'e1', dayOfWeek, isActive: true },
    ]);
    const [emp] = await listHandler.execute();
    expect(emp.isAvailableToday).toBe(true);
  });

  it('marks employee as unavailable when they have no availability today', async () => {
    prisma.employee.findMany.mockResolvedValue([BASE_EMPLOYEE]);
    prisma.employeeAvailability.findMany.mockResolvedValue([]);
    const [emp] = await listHandler.execute();
    expect(emp.isAvailableToday).toBe(false);
  });

  it('selects gender and employmentType from database', async () => {
    prisma.employee.findMany.mockResolvedValue([BASE_EMPLOYEE]);
    await listHandler.execute();
    expect(prisma.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ gender: true, employmentType: true }),
      }),
    );
  });
});

describe('public directory prices match the practitioner booking options', () => {
  const defaultLink = { id: 'link', employeeId: 'e1', serviceId: 's1', isActive: true, disabledDeliveryTypes: [] as string[], useCustomPricing: false };
  const config = { deliveryType: 'ONLINE', price: 37000 };
  const option = { id: 'duration', deliveryType: 'ONLINE', price: 32000, currency: 'SAR', employeeServiceId: null, employeeOptions: [] };
  const direct = { id: 's1', isHidden: true, currency: 'SAR', price: 0, bookingConfigs: [config], durationOptions: [option] };

  it.each([
    ['inherited duration', defaultLink, direct, 32000],
    ['config fallback', defaultLink, { ...direct, durationOptions: [] }, 37000],
    ['disabled type', { ...defaultLink, disabledDeliveryTypes: ['ONLINE'] }, direct, null],
    ['hidden price', defaultLink, { ...direct, hidePriceOnBooking: true }, null],
    ['no active config', defaultLink, { ...direct, bookingConfigs: [] }, null],
    ['custom without an owned duration', { ...defaultLink, useCustomPricing: true }, direct, null],
    ['custom duration', { ...defaultLink, useCustomPricing: true }, { ...direct, durationOptions: [
      option, { ...option, employeeServiceId: 'other', price: 1000 }, { ...option, employeeServiceId: 'link', price: 49000 },
    ] }, 49000],
    ['scoped override', defaultLink, { ...direct, durationOptions: [{ ...option, employeeOptions: [
      { employeeServiceId: 'other', priceOverride: 1000 }, { employeeServiceId: 'link', priceOverride: 21000 },
    ] }] }, 21000],
    ['visible service base is not a quote', defaultLink, { ...direct, isHidden: false, price: 100 }, 32000],
    ['non-SAR quote is not SAR', defaultLink, { ...direct, durationOptions: [{ ...option, currency: 'USD' }] }, null],
  ] as const)('uses %s in list and detail without exposing an internal base price', async (_, link, service, expected) => {
    const many = (data: unknown[]) => ({ findMany: jest.fn().mockResolvedValue(data) });
    const db = {
      employee: { ...many([BASE_EMPLOYEE]), findFirst: jest.fn().mockResolvedValue(BASE_EMPLOYEE) },
      rating: { groupBy: jest.fn().mockResolvedValue([]), aggregate: jest.fn().mockResolvedValue({ _avg: { score: null }, _count: { _all: 0 } }) },
      employeeBranch: many([]), employeeAvailability: many([]), employeeService: many([link]), service: many([service]),
    };
    const configService = new ConfigService();
    const [row] = await new ListPublicEmployeesHandler(db as never, configService).execute({ includeDirectClinics: true });
    const detail = await new GetPublicEmployeeHandler(db as never, configService).execute('ahmed', { includeDirectClinics: true });
    expect([row.minServicePrice, detail.minServicePrice]).toEqual([expected, expected]);
    for (const [q] of db.employeeService.findMany.mock.calls) expect(q.where.isActive).toBe(true);
    for (const [q] of db.service.findMany.mock.calls) {
      expect(q.select.bookingConfigs.where).toMatchObject({ isActive: true });
      expect(q.select.durationOptions.where).toMatchObject({ isActive: true });
      expect(q.select.durationOptions.select.employeeOptions.where).toMatchObject({ isActive: true });
    }
  });
});
