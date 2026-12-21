import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload } from './decorators/current-user.decorator';
import { RefreshTokenDto, RequestOtpDto, VerifyOtpDto } from './dto/auth.dto';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_LIMIT_MAX = 3;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async requestOtp(dto: RequestOtpDto) {
    const windowStart = new Date(Date.now() - OTP_TTL_MS);
    const recentCount = await this.prisma.otpCode.count({
      where: {
        phone: dto.phone,
        createdAt: { gte: windowStart },
      },
    });

    if (recentCount >= OTP_RATE_LIMIT_MAX) {
      throw new HttpException(
        'Too many OTP requests. Please wait a few minutes before retrying.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otp = randomInt(100000, 1000000).toString();
    const codeHash = this.hashSecret(otp);

    await this.prisma.otpCode.create({
      data: {
        phone: dto.phone,
        codeHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    // In production, send via SMS/WhatsApp provider; in dev, log for testing
    this.logger.log(`OTP generated for ${dto.phone}`);

    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    return {
      message: 'OTP sent successfully',
      expiresInSeconds: OTP_TTL_MS / 1000,
      ...(isProd ? {} : { devOtp: otp }),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const otpRecord = await this.prisma.otpCode.findFirst({
      where: {
        phone: dto.phone,
        verifiedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new UnauthorizedException('No active OTP found. Request a new one.');
    }

    if (otpRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('OTP has expired. Request a new one.');
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException(
        'Maximum OTP attempts exceeded. Request a new OTP.',
      );
    }

    const incomingHash = this.hashSecret(dto.otp);
    if (!this.safeEqual(incomingHash, otpRecord.codeHash)) {
      await this.prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid OTP code');
    }

    await this.prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { verifiedAt: new Date() },
    });

    // Self-signup is restricted to CUSTOMER or PROVIDER; ADMIN/SUPPORT are provisioned internally
    const requestedRole =
      dto.role === UserRole.PROVIDER ? UserRole.PROVIDER : UserRole.CUSTOMER;

    let user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone: dto.phone,
          role: requestedRole,
          ...(requestedRole === UserRole.CUSTOMER
            ? { customerProfile: { create: {} } }
            : {}),
        },
      });
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Account is suspended');
    }

    const tokens = await this.issueTokenPair(
      user.id,
      user.phone,
      user.role,
      dto.deviceInfo,
    );

    return {
      ...tokens,
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async refresh(dto: RefreshTokenDto) {
    if (!dto.refreshToken) {
      throw new BadRequestException('refreshToken is required');
    }

    const tokenHash = this.hashSecret(dto.refreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing || existing.revokedAt || existing.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (existing.user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Account is suspended');
    }

    // Refresh token rotation: revoke the used token and issue a fresh pair
    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokenPair(
      existing.user.id,
      existing.user.phone,
      existing.user.role,
      existing.deviceInfo ?? undefined,
    );
  }

  async logout(userId: string, refreshToken: string) {
    const tokenHash = this.hashSecret(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { message: 'Logged out successfully' };
  }

  private async issueTokenPair(
    userId: string,
    phone: string,
    role: UserRole,
    deviceInfo?: string,
  ) {
    const payload: JwtPayload = { sub: userId, phone, role };
    const accessToken = await this.jwtService.signAsync(payload);

    const rawRefreshToken = randomBytes(48).toString('hex');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashSecret(rawRefreshToken),
        deviceInfo,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  private hashSecret(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  }
}
