import { Injectable } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

export interface ProjectInvitationMailData {
  organizationName: string;
  role: string;
  projectNames: string[];
  acceptUrl: string;
  expiresAt: Date;
}

@Injectable()
export class ProjectInvitationMail implements Mailable<ProjectInvitationMailData> {
  render(data: ProjectInvitationMailData) {
    return {
      subject: `Invitation to join ${data.organizationName}`,
      // src/mail/templates/project-invitation.html, wrapped in layout.html
      template: 'project-invitation',
      context: {
        organizationName: data.organizationName,
        role: data.role,
        projectNames: data.projectNames,
        acceptUrl: data.acceptUrl,
        expiresAt: data.expiresAt.toISOString(),
      },
    };
  }
}
