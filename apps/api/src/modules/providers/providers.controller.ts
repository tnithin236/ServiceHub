import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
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
import {
  AddVerificationDocumentDto,
  SearchProvidersQueryDto,
  SetProviderServicesDto,
  SetWorkingHoursDto,
  UpsertProviderProfileDto,
  VerifyProviderDto,
} from './dto/providers.dto';
import { ProvidersService } from './providers.service';

@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  // Public customer geo-search endpoint
  @Get('search')
  search(@Query() query: SearchProvidersQueryDto) {
    return this.providersService.searchProviders(query);
  }

  // Provider onboarding & self-service endpoints
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PROVIDER)
  @Get('me')
  getMyProfile(@CurrentUser() user: JwtPayload) {
    return this.providersService.getMyProfile(user.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PROVIDER)
  @Post('profile')
  upsertProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpsertProviderProfileDto,
  ) {
    return this.providersService.upsertProfile(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PROVIDER)
  @Post('documents')
  addDocument(
    @CurrentUser() user: JwtPayload,
    @Body() dto: AddVerificationDocumentDto,
  ) {
    return this.providersService.addDocument(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PROVIDER)
  @Put('services')
  setServices(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SetProviderServicesDto,
  ) {
    return this.providersService.setServices(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PROVIDER)
  @Put('working-hours')
  setWorkingHours(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SetWorkingHoursDto,
  ) {
    return this.providersService.setWorkingHours(user.sub, dto);
  }

  // Admin verification queue
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Get('admin/pending')
  listPending() {
    return this.providersService.listPendingProviders();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Patch('admin/:providerId/verify')
  verifyProvider(
    @Param('providerId') providerId: string,
    @CurrentUser() reviewer: JwtPayload,
    @Body() dto: VerifyProviderDto,
  ) {
    return this.providersService.verifyProvider(providerId, reviewer.sub, dto);
  }
}
