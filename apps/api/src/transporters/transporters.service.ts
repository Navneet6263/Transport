import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PartyListQueryDto, TransporterDto } from '../common/dto/party.dto';
import { PrismaService } from '../prisma/prisma.service';

/** Plain JSON for the bankAccounts column (empty optional fields stored as ""). */
function toData(dto: TransporterDto) {
  const { bankAccounts, ...rest } = dto;
  if (!bankAccounts) return rest;
  return {
    ...rest,
    bankAccounts: bankAccounts.map((a) => ({
      bankName: a.bankName ?? '',
      accountName: a.accountName ?? '',
      accountNo: a.accountNo,
      ifsc: a.ifsc ?? '',
    })),
  };
}

@Injectable()
export class TransportersService {
  constructor(private readonly prisma: PrismaService) {}

  list(query: PartyListQueryDto) {
    const s = query.search?.trim();
    const where: Prisma.TransporterWhereInput = {
      ...(query.activeOnly ? { isActive: true } : {}),
      ...(s
        ? {
            OR: [
              { name: { contains: s, mode: 'insensitive' } },
              { ownerName: { contains: s, mode: 'insensitive' } },
              { phone: { contains: s } },
              { city: { contains: s, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.transporter.findMany({
      where,
      orderBy: { name: 'asc' },
      include: { _count: { select: { consignments: true } } },
    });
  }

  async get(id: string) {
    const t = await this.prisma.transporter.findUnique({ where: { id } });
    if (!t) throw new NotFoundException('Transporter not found');
    return t;
  }

  create(dto: TransporterDto) {
    return this.prisma.transporter.create({ data: toData(dto) });
  }

  async update(id: string, dto: TransporterDto) {
    await this.get(id);
    return this.prisma.transporter.update({ where: { id }, data: toData(dto) });
  }

  async remove(id: string) {
    const used = await this.prisma.consignment.count({ where: { transporterId: id } });
    if (used > 0) {
      throw new ConflictException('This transporter has consignments. Mark it inactive instead of deleting.');
    }
    await this.get(id);
    await this.prisma.transporter.delete({ where: { id } });
  }
}
