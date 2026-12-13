import { ConfigService } from '@nestjs/config';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database';
import type { PublicEmployeeItem } from './list-public-employees.handler';
import { directoryPrice, directoryServiceSelect, publicAssignmentSelect } from './directory-prices';
import { normalizePublicImageUrl } from '../../../../common/media/public-image-url';

@Injectable()
export class GetPublicEmployeeHandler {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  async execute(key: string, options: { includeDirectClinics?: boolean } = {}): Promise<PublicEmployeeItem> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
    const row = await this.prisma.employee.findFirst({
      where: {
        ...(isUuid ? { id: key } : { slug: key }),
        isPublic: true,
        isActive: true,
      },
      select: {
        id: true,
        slug: true,
        nameAr: true,
        nameEn: true,
        title: true,
        specialty: true,
        specialtyAr: true,
        publicBioAr: true,
        publicBioEn: true,
        publicImageUrl: true,
        gender: true,
        employmentType: true,
        experience: true,
        languages: true,
      },
    });
    if (!row) throw new NotFoundException('Employee not found');

    const [ratings, links, branchLinks, anyAvail, todayAvailability] = await Promise.all([
      this.prisma.rating.aggregate({
        where: { employeeId: row.id, isPublic: true },
        _avg: { score: true },
        _count: { _all: true },
      }),
      this.prisma.employeeService.findMany({
        where: { employeeId: row.id, isActive: true },
        select: publicAssignmentSelect,
      }),
      this.prisma.employeeBranch.findMany({
        where: { employeeId: row.id },
        select: { branchId: true },
      }),
      this.prisma.employeeAvailability.findMany({
        where: { employeeId: row.id, isActive: true },
        select: { id: true, dayOfWeek: true },
      }),
      this.prisma.employeeAvailability.findMany({
        where: { employeeId: row.id, isActive: true, dayOfWeek: new Date().getDay() },
        select: { id: true },
      }),
    ]);

    const linkedServiceIds = links.map((l) => l.serviceId);
    const linkedBranchIds = branchLinks.map((b) => b.branchId);
    const services =
      linkedServiceIds.length > 0
        ? await this.prisma.service.findMany({
            // See docs/architecture/clinic-service-booking-contract.md: opt in only to
            // the hidden booking link of an active DIRECT clinic.
            where: options.includeDirectClinics
              ? {
                  id: { in: linkedServiceIds }, isActive: true, archivedAt: null,
                  OR: [
                    { isHidden: false, OR: [{ categoryId: null }, { category: { isActive: true } }] },
                    { isHidden: true, category: { isActive: true, bookingMode: 'DIRECT' } },
                  ],
                }
              : { id: { in: linkedServiceIds }, isActive: true, isHidden: false, archivedAt: null, OR: [{ categoryId: null }, { category: { isActive: true } }] },
            select: directoryServiceSelect(links),
          })
        : [];
    const serviceById = new Map(services.map(service => [service.id, service]));

    const serviceIds: string[] = [];
    const prices: number[] = [];
    for (const link of links) {
      const service = serviceById.get(link.serviceId);
      if (!service) continue;
      serviceIds.push(link.serviceId);
      const price = directoryPrice(link, service);
      if (price !== null) prices.push(price);
    }

    const activeBranches =
      linkedBranchIds.length > 0
        ? await this.prisma.branch.findMany({
            where: { id: { in: linkedBranchIds }, isActive: true },
            select: { id: true },
          })
        : [];
    const activeBranchIds = new Set(activeBranches.map((b) => b.id));
    const branchIds = branchLinks.map((b) => b.branchId).filter((branchId) => activeBranchIds.has(branchId));

    const display = row.nameAr ?? row.nameEn ?? '';
    const tokens = display.trim().split(/\s+/).filter(Boolean);
    const firstName = tokens.length > 0 ? tokens[0] : '';
    const lastName = tokens.length > 1 ? tokens.slice(1).join(' ') : '';

    const publicImageUrl = normalizePublicImageUrl(row.publicImageUrl, row.id, this.config.get<string>('API_PUBLIC_URL') || `http://localhost:${this.config.get<number>('PORT') || 5200}`);
    return {
      ...row,
      publicImageUrl,
      experience: row.experience ?? 0,
      gender: row.gender ?? null,
      ratingAverage: ratings._avg.score ?? null,
      ratingCount: ratings._count._all,
      minServicePrice: prices.length > 0 ? Math.min(...prices) : null,
      isAvailableToday: todayAvailability.length > 0,
      serviceIds,
      branchIds,
      isBookable: serviceIds.length > 0 && branchIds.length > 0 && anyAvail.length > 0,
      availableDaysOfWeek: Array.from(new Set(anyAvail.map((a) => a.dayOfWeek))).sort((a, b) => a - b),
      rating: ratings._avg.score ?? 0,
      reviewCount: ratings._count._all,
      user: {
        id: row.id,
        firstName,
        lastName,
        email: '',
        phone: null,
        avatarUrl: publicImageUrl,
      },
    };
  }
}
