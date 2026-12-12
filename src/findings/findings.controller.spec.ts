import { Test, TestingModule } from '@nestjs/testing';
import { FindingsController } from './findings.controller.js';
import { FindingsService } from './findings.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { getMapperToken } from '@automapper/nestjs';
import { vi } from 'vitest';

describe('FindingsController', () => {
  let controller: FindingsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FindingsController],
      providers: [
        {
          provide: FindingsService,
          useValue: {},
        },
        {
          provide: AccessContextService,
          useValue: {},
        },
        {
          provide: getMapperToken(),
          useValue: { map: vi.fn((x) => x), mapArray: vi.fn((x) => x) },
        },
      ],
    }).compile();

    controller = module.get<FindingsController>(FindingsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
