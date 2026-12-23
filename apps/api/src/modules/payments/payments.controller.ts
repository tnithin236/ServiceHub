import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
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
import { CreatePaymentOrderDto, RefundBookingDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post('orders')
  createOrder(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreatePaymentOrderDto,
  ) {
    return this.paymentsService.createOrder(user.sub, dto);
  }

  // Webhook endpoint verified via x-razorpay-signature (not JWT)
  @Post('webhooks/razorpay')
  handleRazorpayWebhook(
    @Body() payload: Record<string, unknown>,
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    return this.paymentsService.handleRazorpayWebhook(
      payload as never,
      signature,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Post('refunds')
  refundBooking(
    @CurrentUser() actor: JwtPayload,
    @Body() dto: RefundBookingDto,
  ) {
    return this.paymentsService.refundBooking(actor.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('bookings/:bookingId/ledger')
  getBookingLedger(
    @Param('bookingId') bookingId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.paymentsService.getBookingLedger(
      bookingId,
      user.sub,
      user.role,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Post('bookings/:bookingId/settle')
  settleBooking(
    @Param('bookingId') bookingId: string,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.paymentsService.settleBooking(bookingId, actor.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPPORT)
  @Get('reconciliation')
  runDailyReconciliation() {
    return this.paymentsService.runDailyReconciliation();
  }
}
