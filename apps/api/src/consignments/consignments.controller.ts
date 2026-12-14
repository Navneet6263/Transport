import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { ConsignmentDto, ConsignmentListQueryDto, TransporterPaymentDto } from './consignments.dto';
import { ConsignmentsService } from './consignments.service';

@Controller('consignments')
export class ConsignmentsController {
  constructor(private readonly service: ConsignmentsService) {}

  @Get()
  list(@Query() query: ConsignmentListQueryDto) {
    return this.service.list(query);
  }

  @Get('by-lr/:lrNo')
  byLr(@Param('lrNo') lrNo: string) {
    return this.service.getByLr(lrNo);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  @Post()
  create(@Body() dto: ConsignmentDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user.id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: ConsignmentDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/transporter-payment')
  transporterPayment(@Param('id') id: string, @Body() dto: TransporterPaymentDto) {
    return this.service.updateTransporterPayment(id, dto);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
