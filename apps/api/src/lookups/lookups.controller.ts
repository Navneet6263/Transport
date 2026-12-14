import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Roles } from '../common/decorators/auth.decorators';
import { LookupsService } from './lookups.service';

class NameDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;
}

@Controller('lookups')
export class LookupsController {
  constructor(private readonly lookups: LookupsService) {}

  @Get('materials')
  materials(@Query('search') search?: string) {
    return this.lookups.materials(search);
  }

  @Roles(Role.ADMIN)
  @Delete('materials/:id')
  @HttpCode(204)
  deleteMaterial(@Param('id') id: string) {
    return this.lookups.deleteMaterial(id);
  }

  @Get('load-types')
  loadTypes() {
    return this.lookups.loadTypes();
  }

  @Roles(Role.ADMIN)
  @Post('load-types')
  addLoadType(@Body() dto: NameDto) {
    return this.lookups.addLoadType(dto.name);
  }

  @Roles(Role.ADMIN)
  @Delete('load-types/:id')
  @HttpCode(204)
  deleteLoadType(@Param('id') id: string) {
    return this.lookups.deleteLoadType(id);
  }
}
