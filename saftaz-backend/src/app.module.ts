import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { ProxyAwareThrottlerGuard } from './common/guards/throttler.guard';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';
import { validateConfig } from './common/config.validation';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { CommunityModule } from './community/community.module';
import { EventsModule } from './events/events.module';
import { GamesModule } from './games/games.module';
import { GiveawaysModule } from './giveaways/giveaways.module';
import { HealthModule } from './health/health.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { MailModule } from './mail/mail.module';
import { MainLogModule } from './main-log/main-log.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { StreamersModule } from './streamers/streamers.module';
import { StreamsModule } from './streams/streams.module';
import { UsersModule } from './users/users.module';
import { VideosModule } from './videos/videos.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateConfig }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }] }),
    PrismaModule,
    CommonModule,
    MailModule,
    MainLogModule,
    AuthModule,
    UsersModule,
    NotificationsModule,
    StreamersModule,
    StreamsModule,
    VideosModule,
    GamesModule,
    CommunityModule,
    LeaderboardModule,
    GiveawaysModule,
    EventsModule,
    IntegrationsModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ProxyAwareThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
