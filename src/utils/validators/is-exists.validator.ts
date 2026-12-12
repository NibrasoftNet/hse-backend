import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import {
  DataSource,
  EntityTarget,
  FindOptionsWhere,
  ObjectLiteral,
} from 'typeorm';

@ValidatorConstraint({ name: 'IsExist', async: true })
@Injectable()
export class IsExist implements ValidatorConstraintInterface {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async validate(value: unknown, args: ValidationArguments): Promise<boolean> {
    if (value === null || value === undefined || value === '') {
      return false;
    }

    const [entity, property] = args.constraints as [
      EntityTarget<ObjectLiteral>,
      string,
    ];
    const repository = this.dataSource.getRepository(entity);
    const where = { [property]: value } as FindOptionsWhere<ObjectLiteral>;

    return (await repository.count({ where })) > 0;
  }

  defaultMessage(args: ValidationArguments): string {
    const [entity, property] = args.constraints as [
      EntityTarget<ObjectLiteral>,
      string,
    ];
    const entityName =
      typeof entity === 'string'
        ? entity
        : entity instanceof Function
          ? entity.name
          : 'options' in entity
            ? entity.options.name
            : entity.name;

    return `${args.property} with ${property} "${String(args.value)}" does not exist in ${entityName}`;
  }
}
