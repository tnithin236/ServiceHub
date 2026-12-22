import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import {
  CurrentUser,
  JwtPayload,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  CreateCommissionRuleDto,
  CreateDisputeDto,
  ResolveDisputeDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // Customer or Provider can raise a dispute on their booking
  @Roles(UserRole.CUSTOMER, UserRole.PROVIDER)
  @Post('disputes')
  raiseDispute(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateDisputeDto,
  ) {
    return this.adminService.raiseDispute(user.sub, user.role, dto);
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Get('admin/analytics')
  getAnalytics() {
    return this.adminService.getAnalytics();
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Get('admin/disputes')
  listDisputes() {
    return this.adminService.listDisputes();
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Patch('admin/disputes/:id/resolve')
  resolveDispute(
    @Param('id') id: string,
    @CurrentUser() actor: JwtPayload,
    @Body() dto: ResolveDisputeDto,
  ) {
    return this.adminService.resolveDispute(id, actor.sub, dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/users/:userId/status')
  updateUserStatus(
    @Param('userId') userId: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminService.updateUserStatus(userId, dto);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/commission-rules')
  createCommissionRule(@Body() dto: CreateCommissionRuleDto) {
    return this.adminService.createCommissionRule(dto);
  }
}
