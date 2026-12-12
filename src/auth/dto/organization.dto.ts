import { EntityHelperDto } from "@/utils/dtos/entity-helper.dto.js";
import { AutoMap } from "@automapper/classes";

export class OrganizationDto extends EntityHelperDto {
  @AutoMap()
  id!: string;

  @AutoMap()
  name!: string;

  @AutoMap()
  slug!: string;

  @AutoMap()
  logo: string | null;

  @AutoMap()
  metadata: string | null;

  @AutoMap()
  type!: string;
}
