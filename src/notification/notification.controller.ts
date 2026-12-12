import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import { ALL_ORGANIZATION_ACCESS_ROLES } from '../auth/organization/organization.constants.js';
import type { AppSession } from '../access/access-context.service.js';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto.js';
import { NotificationQueryDto } from './dto/notification-query.dto.js';
import { NotificationService } from './notification.service.js';

@ApiTags('Notifications')
@ApiBearerAuth('bearerAuth')
@OrgRoles([...ALL_ORGANIZATION_ACCESS_ROLES])
@Controller({ path: 'notifications', version: '1' })
export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  @ApiOperation({ summary: "List the signed-in user's notifications" })
  list(@Session() session: AppSession, @Query() query: NotificationQueryDto) {
    return this.notifications.listForUser(session.user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Count unread notifications' })
  async unreadCount(@Session() session: AppSession) {
    return { unread: await this.notifications.unreadCount(session.user.id) };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  @ApiResponse({ status: 404, description: 'Notification not found.' })
  async markRead(
    @Session() session: AppSession,
    @Param('id') id: string,
  ) {
    return this.notifications.markRead(session.user.id, id);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark every notification as read' })
  markAllRead(@Session() session: AppSession) {
    return this.notifications.markAllRead(session.user.id);
  }

  @Post('device-tokens')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register or refresh an FCM device token' })
  registerDeviceToken(
    @Session() session: AppSession,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    return this.notifications.registerDeviceToken(session.user.id, dto);
  }

  @Delete('device-tokens/:token')
  @ApiOperation({ summary: 'Remove an FCM device token' })
  async removeDeviceToken(
    @Session() session: AppSession,
    @Param('token') token: string,
  ) {
    await this.notifications.removeDeviceToken(session.user.id, token);
    return { removed: true };
  }
}
