import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, CreateUserDto, UpdateUserDto } from './users.dto';

const PUBLIC_FIELDS = { id: true, name: true, email: true, role: true, isActive: true, createdAt: true } as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  list() {
    return this.prisma.user.findMany({ select: PUBLIC_FIELDS, orderBy: { createdAt: 'asc' } });
  }

  async create(dto: CreateUserDto) {
    try {
      return await this.prisma.user.create({
        data: {
          name: dto.name.trim(),
          email: dto.email.trim().toLowerCase(),
          role: dto.role,
          passwordHash: await this.auth.hashPassword(dto.password),
        },
        select: PUBLIC_FIELDS,
      });
    } catch (e) {
      throw this.mapError(e);
    }
  }

  async update(id: string, dto: UpdateUserDto, actingUserId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');

    const demotingOrDisabling = dto.role === Role.MANAGER || dto.isActive === false;
    if (demotingOrDisabling && existing.role === Role.ADMIN) {
      if (id === actingUserId) throw new BadRequestException('You cannot remove your own admin access');
      await this.ensureAnotherActiveAdmin(id);
    }

    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          email: dto.email?.trim().toLowerCase(),
          role: dto.role,
          isActive: dto.isActive,
          passwordHash: dto.password ? await this.auth.hashPassword(dto.password) : undefined,
        },
        select: PUBLIC_FIELDS,
      });
    } catch (e) {
      throw this.mapError(e);
    }
  }

  async changeOwnPassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await this.auth.hashPassword(dto.newPassword) },
    });
  }

  private async ensureAnotherActiveAdmin(excludeId: string) {
    const others = await this.prisma.user.count({
      where: { role: Role.ADMIN, isActive: true, id: { not: excludeId } },
    });
    if (others === 0) throw new BadRequestException('At least one active admin is required');
  }

  private mapError(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return new ConflictException('A user with this email already exists');
    }
    return e;
  }
}
