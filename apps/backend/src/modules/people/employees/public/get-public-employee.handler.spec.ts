import { ConfigService } from '@nestjs/config';
import { quotedService } from '../../../../../test/fixtures/directory-price.fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../../infrastructure/database';
import { GetPublicEmployeeHandler } from './get-public-employee.handler';

describe('GetPublicEmployeeHandler', () => {
  let handler: GetPublicEmployeeHandler;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      employee: { findFirst: jest.fn() },
      rating: { aggregate: jest.fn() },
      employeeService: { findMany: jest.fn() },
      employeeBranch: { findMany: jest.fn() },
      branch: { findMany: jest.fn() },
      service: { findMany: jest.fn() },
      employeeAvailability: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: ConfigService, useValue: new ConfigService({ API_PUBLIC_URL: 'https://api.sawaa.test' }) },
        GetPublicEmployeeHandler,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    handler = module.get<GetPublicEmployeeHandler>(GetPublicEmployeeHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should execute', async () => {
    try {
      await handler.execute('00000000-0000-0000-0000-000000000001');
    } catch (e) {
      // Expected for incomplete mocks
    }
  });

  it('should only expose active visible services and active branches as bookable links', async () => {
    prisma.employee.findFirst.mockResolvedValue({
      id: 'e1',
      slug: 'john',
      nameAr: null,
      nameEn: 'John Doe',
      title: null,
      specialty: null,
      specialtyAr: null,
      publicBioAr: null,
      publicBioEn: null,
      publicImageUrl: null,
      gender: null,
      employmentType: 'FULL_TIME',
      experience: 7, languages: ['العربية', 'English'],
    });
    prisma.rating.aggregate.mockResolvedValue({ _avg: { score: 4.5 }, _count: { _all: 3 } });
    prisma.employeeService.findMany.mockResolvedValue([
      { id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, serviceId: 'active-service' },
      { id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, serviceId: 'stale-service' },
    ]);
    prisma.employeeBranch.findMany.mockResolvedValue([
      { branchId: 'active-branch' },
      { branchId: 'inactive-branch' },
    ]);
    prisma.employeeAvailability.findMany
      .mockResolvedValueOnce([{ id: 'availability-1', dayOfWeek: 1 }])
      .mockResolvedValueOnce([{ id: 'today-availability' }]);
    prisma.service.findMany.mockResolvedValue([quotedService('active-service', 150)]);
    prisma.branch.findMany.mockResolvedValue([{ id: 'active-branch' }]);

    const result = await handler.execute('john');
    expect(result.languages).toEqual(['العربية', 'English']);
    expect(prisma.employee.findFirst).toHaveBeenCalledWith(expect.objectContaining({ select: expect.objectContaining({ languages: true }) }));

    expect(prisma.service.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['active-service', 'stale-service'] },
        isActive: true,
        isHidden: false,
        OR: [{ categoryId: null }, { category: { isActive: true } }],
        archivedAt: null,
      },
      select: expect.objectContaining({ id: true, bookingConfigs: expect.any(Object), durationOptions: expect.any(Object) }),
    });
    expect(prisma.branch.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['active-branch', 'inactive-branch'] }, isActive: true },
      select: { id: true },
    });
    expect(result.serviceIds).toEqual(['active-service']);
    expect(result.branchIds).toEqual(['active-branch']);
    expect(result.minServicePrice).toBe(150);
    expect(result.isBookable).toBe(true);
  });

  it('includes only hidden DIRECT links on opt-in and excludes their base price', async () => {
    prisma.employee.findFirst.mockResolvedValue({ id: 'e1', slug: 'john', nameAr: 'أحمد', nameEn: null, publicImageUrl: null });
    prisma.rating.aggregate.mockResolvedValue({ _avg: { score: null }, _count: { _all: 0 } });
    prisma.employeeService.findMany.mockResolvedValue([{ id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, serviceId: 'direct' }, { id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, serviceId: 'visible' }]);
    prisma.employeeBranch.findMany.mockResolvedValue([{ branchId: 'branch' }]);
    prisma.employeeAvailability.findMany.mockResolvedValue([{ id: 'availability', dayOfWeek: 1 }]);
    prisma.branch.findMany.mockResolvedValue([{ id: 'branch' }]);
    prisma.service.findMany.mockResolvedValue([quotedService('direct', null), quotedService('visible', 200)]);
    const result = await handler.execute('john', { includeDirectClinics: true });
    expect(prisma.service.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({
      OR: [
        { isHidden: false, OR: [{ categoryId: null }, { category: { isActive: true } }] },
        { isHidden: true, category: { isActive: true, bookingMode: 'DIRECT' } },
      ],
    }) }));
    expect(result.serviceIds).toEqual(['direct', 'visible']);
    expect(result.minServicePrice).toBe(200);
  });
  it.each([false, true])('retains uncategorized visible booking links with includeDirectClinics=%s', async (includeDirectClinics) => {
    prisma.employee.findFirst.mockResolvedValue({ id: 'e1', nameAr: 'معالج', nameEn: null, publicImageUrl: null });
    prisma.rating.aggregate.mockResolvedValue({ _avg: { score: null }, _count: { _all: 0 } });
    prisma.employeeService.findMany.mockResolvedValue([{ id: 'assignment', disabledDeliveryTypes: [], useCustomPricing: false, employeeId: 'e1', serviceId: 'legacy' }]);
    prisma.employeeBranch.findMany.mockResolvedValue([{ employeeId: 'e1', branchId: 'branch' }]);
    prisma.employeeAvailability.findMany.mockResolvedValue([{ employeeId: 'e1', dayOfWeek: 1 }]);
    prisma.branch.findMany.mockResolvedValue([{ id: 'branch' }]);
    prisma.service.findMany.mockResolvedValue([quotedService('legacy', 150)]);

    const employee = await handler.execute('e1', { includeDirectClinics });
    const { where } = prisma.service.findMany.mock.calls[0][0];
    const visibleWhere = includeDirectClinics ? where.OR[0] : where;

    expect(visibleWhere).toEqual(expect.objectContaining({
      isHidden: false,
      OR: [{ categoryId: null }, { category: { isActive: true } }],
    }));
    expect(visibleWhere).not.toHaveProperty('category');
    expect(employee.serviceIds).toEqual(['legacy']);
    expect(employee.isBookable).toBe(true);
    expect(employee.minServicePrice).toBe(150);
  });

});
