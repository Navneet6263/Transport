import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CustomerDto, PartyListQueryDto } from '../common/dto/party.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  list(query: PartyListQueryDto) {
    const s = query.search?.trim();
    const where: Prisma.CustomerWhereInput = {
      ...(query.activeOnly ? { isActive: true } : {}),
      ...(s
        ? {
            OR: [
              { name: { contains: s, mode: 'insensitive' } },
              { contactPerson: { contains: s, mode: 'insensitive' } },
              { gstin: { contains: s, mode: 'insensitive' } },
              { city: { contains: s, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.customer.findMany({
      where,
      orderBy: { name: 'asc' },
      include: { _count: { select: { consignments: true, invoices: true } } },
    });
  }

  async get(id: string) {
    const c = await this.prisma.customer.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Customer not found');
    return c;
  }

  create(dto: CustomerDto) {
    return this.prisma.customer.create({ data: dto });
  }

  async update(id: string, dto: CustomerDto) {
    await this.get(id);
    return this.prisma.customer.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const used = await this.prisma.consignment.count({ where: { customerId: id } });
    if (used > 0) {
      throw new ConflictException('This customer has consignments. Mark it inactive instead of deleting.');
    }
    await this.get(id);
    await this.prisma.customer.delete({ where: { id } });
  }
}
