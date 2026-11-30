import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { AdminService } from './admin.service';
import { AdminUsersQueryDto, AnalyticsQueryDto, AuditLogQueryDto, UpdateRoleDto } from './dto/admin.dto';

@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard')
  @ResponseMessage('Dashboard retrieved')
  dashboard() {
    return this.admin.dashboard();
  }

  @Get('users')
  @ResponseMessage('Users retrieved')
  users(@Query() q: AdminUsersQueryDto) {
    return this.admin.users(q);
  }

  @Patch('users/:id/role')
  @ResponseMessage('User role updated')
  updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.admin.updateRole(id, dto, user, clientIp(req));
  }

  @Get('audit-logs')
  @ResponseMessage('Audit logs retrieved')
  auditLogs(@Query() q: AuditLogQueryDto) {
    return this.admin.auditLogs(q);
  }

  @Get('analytics')
  @ResponseMessage('Analytics retrieved')
  analytics(@Query() q: AnalyticsQueryDto) {
    return this.admin.analytics(q);
  }
}
