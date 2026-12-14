import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DollarCurrencyQuoteService } from './dollar-currency-quote.service';

describe('DollarCurrencyQuoteService', () => {
  let service: DollarCurrencyQuoteService;
  const findCurrency = jest.fn();
  const findQuote = jest.fn();
  const create = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    findCurrency.mockReset();
    findQuote.mockReset();
    create.mockReset();
    update.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DollarCurrencyQuoteService,
        {
          provide: PrismaService,
          useValue: {
            currency: { findUnique: findCurrency },
            dollarCurrencyQuote: {
              findMany: jest.fn(),
              findUnique: findQuote,
              create,
              update,
              delete: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<DollarCurrencyQuoteService>(
      DollarCurrencyQuoteService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('creates a quote after checking that its currency exists', async () => {
    findCurrency.mockResolvedValue({ id: 'currency-id' });
    create.mockResolvedValue({ id: 'quote-id' });

    await expect(
      service.add({
        currencyId: 'currency-id',
        date: '2026-11-26T00:00:00.000Z',
        usdValue: 1.02,
      }),
    ).resolves.toEqual({ id: 'quote-id' });
    expect(create).toHaveBeenCalledWith({
      data: {
        currencyId: 'currency-id',
        date: new Date('2026-11-26T00:00:00.000Z'),
        usdValue: 1.02,
      },
      include: { currency: true },
    });
  });

  it('updates an asset quote from the current Argentina day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-14T02:00:00.000Z'));
    findQuote.mockResolvedValue({
      id: 'quote-id',
      date: new Date('2026-12-13T00:00:00.000Z'),
      currency: { id: 'currency-id' },
    });
    update.mockResolvedValue({
      id: 'quote-id',
      usdValue: 1.25,
      currency: { id: 'currency-id' },
    });

    await expect(
      service.update('quote-id', { usdValue: 1.25 }),
    ).resolves.toMatchObject({ usdValue: 1.25 });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'quote-id' },
      data: { usdValue: 1.25 },
      include: { currency: true },
    });
  });

  it('rejects updating an asset quote from a past day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-14T12:00:00.000Z'));
    findQuote.mockResolvedValue({
      id: 'quote-id',
      date: new Date('2026-12-13T00:00:00.000Z'),
      currency: { id: 'currency-id' },
    });

    await expect(
      service.update('quote-id', { usdValue: 1.25 }),
    ).rejects.toThrow(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects a non-positive updated asset quote', async () => {
    await expect(service.update('quote-id', { usdValue: 0 })).rejects.toThrow(
      BadRequestException,
    );
    expect(findQuote).not.toHaveBeenCalled();
  });
});
