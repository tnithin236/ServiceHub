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
import { BookingsService } from './bookings.service';
import { CreateBookingDto, TransitionBookingDto } from './dto/bookings.dto';

@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Roles(UserRole.CUSTOMER)
  @Post()
  createBooking(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.createBooking(user.sub, dto);
  }

  @Get()
  listMyBookings(@CurrentUser() user: JwtPayload) {
    return this.bookingsService.listMyBookings(user.sub, user.role);
  }

  @Get(':id')
  getBookingById(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.bookingsService.getBookingById(id, user.sub, user.role);
  }

  @Patch(':id/transition')
  transitionBooking(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: TransitionBookingDto,
  ) {
    return this.bookingsService.transitionBooking(
      id,
      user.sub,
      user.role,
      dto,
    );
  }
}
