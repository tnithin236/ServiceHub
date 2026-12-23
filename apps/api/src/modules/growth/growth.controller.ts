import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import {
  CurrentUser,
  JwtPayload,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  ActivateFeaturedListingDto,
  ActivateSubscriptionDto,
  CreatePromoCodeDto,
  ValidatePromoDto,
} from './dto/growth.dto';
import { GrowthService } from './growth.service';

@Controller('growth')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GrowthController {
  constructor(private readonly growthService: GrowthService) {}

  @Roles(UserRole.PROVIDER)
  @Post('subscriptions')
  activateSubscription(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ActivateSubscriptionDto,
  ) {
    return this.growthService.activateSubscription(user.sub, dto);
  }

  @Roles(UserRole.PROVIDER)
  @Post('featured')
  activateFeaturedListing(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ActivateFeaturedListingDto,
  ) {
    return this.growthService.activateFeaturedListing(user.sub, dto);
  }

  @Roles(UserRole.ADMIN)
  @Post('promos')
  createPromoCode(@Body() dto: CreatePromoCodeDto) {
    return this.growthService.createPromoCode(dto);
  }

  @Roles(UserRole.CUSTOMER)
  @Post('promos/validate')
  validatePromoCode(@Body() dto: ValidatePromoDto) {
    return this.growthService.validatePromoCode(dto);
  }
}
