import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { CurrencyService } from './currency.service';

describe('CurrencyService', () => {
  let service: CurrencyService;
  const findCurrencyType = jest.fn();
  const findCurrencies = jest.fn();
  const findCurrency = jest.fn();
  const findFinancialAccounts = jest.fn();
  const create = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    findCurrencyType.mockReset();
    findCurrencies.mockReset();
    findCurrency.mockReset();
    findFinancialAccounts.mockReset();
    create.mockReset();
    update.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CurrencyService,
        {
          provide: PrismaService,
          useValue: {
            currencyType: { findUnique: findCurrencyType },
            financialAccount: { findMany: findFinancialAccounts },
            currency: {
              findMany: findCurrencies,
              findUnique: findCurrency,
              create,
              update,
              delete: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<CurrencyService>(CurrencyService);
  });

  it('returns currencies with their total movement counts', async () => {
    findCurrencies.mockResolvedValue([
      { id: 'ars-id', code: 'ARS', currencyType: { name: 'Fiat' } },
      { id: 'btc-id', code: 'BTC', currencyType: { name: 'Crypto' } },
    ]);
    findFinancialAccounts.mockResolvedValue([
      { currencyId: 'ars-id', _count: { movements: 2 } },
      { currencyId: 'ars-id', _count: { movements: 3 } },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      {
        id: 'ars-id',
        code: 'ARS',
        currencyType: { name: 'Fiat' },
        movementCount: 5,
      },
      {
        id: 'btc-id',
        code: 'BTC',
        currencyType: { name: 'Crypto' },
        movementCount: 0,
      },
    ]);
  });

  it('creates a currency after validating its type', async () => {
    const currency = {
      id: 'currency-id',
      code: 'ARS',
      name: 'Argentine Peso',
      symbol: '$',
      currencyType: { id: 'type-id', name: 'Fiat' },
    };
    findCurrencyType.mockResolvedValue({ id: 'type-id' });
    create.mockResolvedValue(currency);

    await expect(
      service.add({
        currencyTypeId: 'type-id',
        code: ' ARS ',
        name: ' Argentine Peso ',
        symbol: ' $ ',
      }),
    ).resolves.toEqual(currency);
    expect(create).toHaveBeenCalledWith({
      data: {
        currencyTypeId: 'type-id',
        code: 'ARS',
        name: 'Argentine Peso',
        symbol: '$',
      },
      include: { currencyType: true },
    });
  });

  it('updates all asset fields when there are no movements', async () => {
    findCurrency.mockResolvedValue({ id: 'currency-id' });
    findFinancialAccounts.mockResolvedValue([
      { _count: { movements: 0 } },
    ]);
    findCurrencyType.mockResolvedValue({ id: 'type-id' });
    const updatedCurrency = { id: 'currency-id', code: 'ARS' };
    update.mockResolvedValue(updatedCurrency);

    await expect(
      service.update('currency-id', {
        currencyTypeId: 'type-id',
        code: ' ARS ',
        name: ' Argentine Peso ',
        symbol: ' $ ',
      }),
    ).resolves.toEqual(updatedCurrency);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'currency-id' },
      data: {
        currencyTypeId: 'type-id',
        code: 'ARS',
        name: 'Argentine Peso',
        symbol: '$',
      },
      include: { currencyType: true },
    });
  });

  it('rejects every asset update if one of its accounts has movements', async () => {
    findCurrency.mockResolvedValue({ id: 'currency-id' });
    findFinancialAccounts.mockResolvedValue([
      { _count: { movements: 0 } },
      { _count: { movements: 1 } },
    ]);

    await expect(
      service.update('currency-id', {
        currencyTypeId: 'type-id',
        code: 'XBT',
        name: 'Bitcoin',
        symbol: '₿',
      }),
    ).rejects.toThrow('A financial asset with movements cannot be modified');
    expect(update).not.toHaveBeenCalled();
    expect(findCurrencyType).not.toHaveBeenCalled();
  });
});
