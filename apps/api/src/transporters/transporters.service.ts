import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PartyListQueryDto, TransporterDto } from '../common/dto/party.dto';
import { PrismaService } from '../prisma/prisma.service';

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
    return this.prisma.transporter.create({ data: dto });
  }

  async update(id: string, dto: TransporterDto) {
    await this.get(id);
    return this.prisma.transporter.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const used = await this.prisma.consignment.count({ where: { transporterId: id } });
    if (used > 0) {
      throw new ConflictException('This transporter has trips. Mark it inactive instead of deleting.');
    }
    await this.get(id);
    await this.prisma.transporter.delete({ where: { id } });
  }
}
