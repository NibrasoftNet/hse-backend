import { Injectable } from '@nestjs/common';
import { Role } from '../../../roles/entities/role.entity';
import { Status } from '../../../statuses/entities/status.entity';
import { faker } from '@faker-js/faker';
import { RoleCodeEnum } from '@/enums/roles.enum';
import { StatusCodeEnum } from '@/enums/statuses.enum';
import { UserTenantEntity } from '../../../users-tenant/entities/user-tenant.entity';

@Injectable()
export class TenantFactory {
  constructor() {}

  /**
   * Creates a group of 3 tenants under the same tenant ID
   * One tenant with TenantAdmin role, one with TenantEditor, and one with TenantViewer
   */
  createTenantGroup(): Partial<UserTenantEntity>[] {
    const tenantId = faker.database.mongodbObjectId();

    const activeStatus = {
      id: StatusCodeEnum.ACTIVE,
      name: 'ACTIVE',
      code: StatusCodeEnum.ACTIVE,
    } as Status;

    const tenantAdminRole = {
      id: RoleCodeEnum.TENANTADMIN,
      name: 'TENANTADMIN',
      code: RoleCodeEnum.TENANTADMIN,
    } as Role;

    const tenantEditorRole = {
      id: RoleCodeEnum.TENANTEDITOR,
      name: 'TENANTEDITOR',
      code: RoleCodeEnum.TENANTEDITOR,
    } as Role;

    const tenantViewerRole = {
      id: RoleCodeEnum.TENANTVIEWER,
      name: 'TENANTVIEWER',
      code: RoleCodeEnum.TENANTVIEWER,
    } as Role;

    // Create admin tenant
    const adminTenant: Partial<UserTenantEntity> = {
      tenantId,
      email: faker.internet.email().toLowerCase(),
      password: 'Pass123',
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      position: 'Administrator',
      whatsApp: faker.phone.number(),
      role: tenantAdminRole,
      status: activeStatus,
    };

    // Create editor tenant
    const editorTenant: Partial<UserTenantEntity> = {
      tenantId,
      email: faker.internet.email().toLowerCase(),
      password: 'Pass123',
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      position: 'Editor',
      whatsApp: faker.phone.number(),
      role: tenantEditorRole,
      status: activeStatus,
    };

    // Create viewer tenant
    const viewerTenant: Partial<UserTenantEntity> = {
      tenantId,
      email: faker.internet.email().toLowerCase(),
      password: 'Pass123',
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      position: 'Viewer',
      whatsApp: faker.phone.number(),
      role: tenantViewerRole,
      status: activeStatus,
    };

    return [adminTenant, editorTenant, viewerTenant];
  }
}
