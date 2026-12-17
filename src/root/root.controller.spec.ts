import { Test, TestingModule } from '@nestjs/testing';
import { RootController } from './root.controller.js';
import { RootService } from './root.service.js';

describe('RootController', () => {
  let rootController: RootController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [RootController],
      providers: [RootService],
    }).compile();

    rootController = app.get<RootController>(RootController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(rootController.getHello()).toBe('Hello World!');
    });
  });
});
