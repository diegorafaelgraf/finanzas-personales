import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { BlueDollarRateService } from './blue-dollar-rate.service';

describe('BlueDollarRateService', () => {
  let service: BlueDollarRateService;
  const create = jest.fn();
  const findRate = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    create.mockReset();
    findRate.mockReset();
    update.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BlueDollarRateService,
        {
          provide: PrismaService,
          useValue: {
            blueDollarRate: {
              findMany: jest.fn(),
              findUnique: findRate,
              create,
              update,
              delete: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<BlueDollarRateService>(BlueDollarRateService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('creates a rate with a parsed date', async () => {
    create.mockResolvedValue({ id: 'rate-id' });

    await expect(
      service.add({ date: '2026-11-26T00:00:00.000Z', usdArsBuy: 1450 }),
    ).resolves.toEqual({ id: 'rate-id' });
    expect(create).toHaveBeenCalledWith({
      data: {
        date: new Date('2026-11-26T00:00:00.000Z'),
        usdArsBuy: 1450,
      },
    });
  });

  it('rejects a non-positive buy rate', async () => {
    await expect(
      service.add({ date: '2026-11-26', usdArsBuy: 0 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('updates a blue dollar rate from the current Argentina day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-14T02:00:00.000Z'));
    findRate.mockResolvedValue({
      id: 'rate-id',
      date: new Date('2026-12-13T00:00:00.000Z'),
    });
    update.mockResolvedValue({ id: 'rate-id', usdArsBuy: 1500 });

    await expect(
      service.update('rate-id', { usdArsBuy: 1500 }),
    ).resolves.toEqual({ id: 'rate-id', usdArsBuy: 1500 });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'rate-id' },
      data: { usdArsBuy: 1500 },
    });
  });

  it('rejects updating a blue dollar rate from a past day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-14T12:00:00.000Z'));
    findRate.mockResolvedValue({
      id: 'rate-id',
      date: new Date('2026-12-13T00:00:00.000Z'),
    });

    await expect(
      service.update('rate-id', { usdArsBuy: 1500 }),
    ).rejects.toThrow(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a non-positive updated buy rate', async () => {
    await expect(service.update('rate-id', { usdArsBuy: 0 })).rejects.toThrow(
      BadRequestException,
    );
    expect(findRate).not.toHaveBeenCalled();
  });
});
