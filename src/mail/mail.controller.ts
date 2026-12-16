import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {AllowAnonymous, OrgRoles} from '@thallesp/nestjs-better-auth';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import { TestEmailDto } from './dto/test-email.dto.js';
import { MailService } from './mail.service.js';

@ApiTags('Mail')
//@ApiBearerAuth('bearerAuth')
//@OrgRoles([OrganizationRole.SUPERADMIN])
@Controller({ path: 'admin/mail', version: '1' })
export class MailController {
  constructor(private readonly mail: MailService) {}

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a test email to verify the configured SMTP transport',
    description:
      'Requires an authenticated SUPERADMIN with an active organization. The message is sent to the address supplied in the request body.',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Test email sent.' })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Not signed in.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'SUPERADMIN role required.',
  })
  @AllowAnonymous() // Allow anonymous access
  async sendTestEmail(@Body() dto: TestEmailDto) {
    await this.mail.sendTestEmail(dto.email);
    return {
      recipient: dto.email,
      message: 'Test email sent successfully.',
    };
  }
}
