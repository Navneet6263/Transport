import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, MinLength } from 'class-validator';
import type { Response } from 'express';
import { AUTH_COOKIE } from '../common/constants';
import { AuthUser, CurrentUser, Public } from '../common/decorators/auth.decorators';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Secure cookies need HTTPS. COOKIE_SECURE=false allows a plain-HTTP demo (e.g. on a bare IP). */
function secureCookie(): boolean {
  const flag = process.env.COOKIE_SECURE;
  if (flag === 'true' || flag === 'false') return flag === 'true';
  return process.env.NODE_ENV === 'production';
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { token, user } = await this.auth.login(dto.email, dto.password);
    res.cookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie(),
      maxAge: SEVEN_DAYS_MS,
      path: '/',
    });
    return { user };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
