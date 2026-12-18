import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient | PrismaService;

/** Collapse whitespace so "Steel  Coils " and "Steel Coils" are the same material. */
export function normaliseLabel(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

@Injectable()
export class LookupsService {
  constructor(private readonly prisma: PrismaService) {}

  materials(search?: string) {
    const s = search?.trim();
    return this.prisma.material.findMany({
      where: s ? { name: { contains: s, mode: 'insensitive' } } : undefined,
      orderBy: { name: 'asc' },
      take: 50,
    });
  }

  /** Remember a material typed by the user so it appears in the dropdown next time. */
  async rememberMaterial(name: string, tx: Tx = this.prisma) {
    const clean = normaliseLabel(name);
    if (!clean) return;
    const existing = await tx.material.findFirst({ where: { name: { equals: clean, mode: 'insensitive' } } });
    if (!existing) await tx.material.create({ data: { name: clean } });
  }

  async deleteMaterial(id: string) {
    await this.prisma.material.delete({ where: { id } });
  }

  loadTypes() {
    return this.prisma.loadType.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  }

  async addLoadType(name: string) {
    const clean = normaliseLabel(name);
    const exists = await this.prisma.loadType.findFirst({ where: { name: { equals: clean, mode: 'insensitive' } } });
    if (exists) throw new ConflictException('This load type already exists');
    const max = await this.prisma.loadType.aggregate({ _max: { sortOrder: true } });
    return this.prisma.loadType.create({ data: { name: clean, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  }

  /** A load type typed on the consignment form (e.g. "Canter") is kept for the dropdown next time. */
  async rememberLoadType(name: string, tx: Tx = this.prisma) {
    const clean = normaliseLabel(name);
    if (!clean) return;
    const existing = await tx.loadType.findFirst({ where: { name: { equals: clean, mode: 'insensitive' } } });
    if (existing) return;
    const max = await tx.loadType.aggregate({ _max: { sortOrder: true } });
    await tx.loadType.create({ data: { name: clean, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  }

  async deleteLoadType(id: string) {
    await this.prisma.loadType.delete({ where: { id } });
  }
}
