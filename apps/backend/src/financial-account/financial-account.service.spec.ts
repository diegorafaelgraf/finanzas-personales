import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialAccountService } from './financial-account.service';

describe('FinancialAccountService', () => {
  let service: FinancialAccountService;
  const findAccountHolder = jest.fn();
  const findAccountType = jest.fn();
  const findCurrency = jest.fn();
  const findFinancialAccount = jest.fn();
  const findFinancialAccounts = jest.fn();
  const aggregateMovements = jest.fn();
  const groupMovements = jest.fn();
  const findLatestBlueDollarRate = jest.fn();
  const groupLatestCurrencyQuoteDates = jest.fn();
  const findCurrencyQuotes = jest.fn();
  const create = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    findAccountHolder.mockReset();
    findAccountType.mockReset();
    findCurrency.mockReset();
    findFinancialAccount.mockReset();
    findFinancialAccounts.mockReset();
    aggregateMovements.mockReset();
    groupMovements.mockReset();
    findLatestBlueDollarRate.mockReset();
    groupLatestCurrencyQuoteDates.mockReset();
    findCurrencyQuotes.mockReset();
    create.mockReset();
    update.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialAccountService,
        {
          provide: PrismaService,
          useValue: {
            accountHolder: { findUnique: findAccountHolder },
            financialAccountType: { findUnique: findAccountType },
            currency: { findUnique: findCurrency },
            financialAccount: {
              findMany: findFinancialAccounts,
              findUnique: findFinancialAccount,
              create,
              update,
              delete: jest.fn(),
            },
            movement: {
              aggregate: aggregateMovements,
              groupBy: groupMovements,
            },
            blueDollarRate: { findFirst: findLatestBlueDollarRate },
            dollarCurrencyQuote: {
              groupBy: groupLatestCurrencyQuoteDates,
              findMany: findCurrencyQuotes,
            },
          },
        },
      ],
    }).compile();

    service = module.get<FinancialAccountService>(FinancialAccountService);
  });

  it('returns the database movement sum in the account currency', async () => {
    const currency = {
      id: 'currency-id',
      code: 'BTC',
      name: 'Bitcoin',
      symbol: '₿',
    };
    findFinancialAccount.mockResolvedValue({
      id: 'account-id',
      currency,
    });
    aggregateMovements.mockResolvedValue({ _sum: { amount: 0.25 } });

    await expect(service.getBalance('account-id')).resolves.toEqual({
      financialAccountId: 'account-id',
      currency,
      balance: 0.25,
    });
    expect(aggregateMovements).toHaveBeenCalledWith({
      where: { financialAccountId: 'account-id' },
      _sum: { amount: true },
    });
  });

  it('returns a zero balance when the account has no movements', async () => {
    findFinancialAccount.mockResolvedValue({
      id: 'account-id',
      currency: { id: 'currency-id', code: 'ARS' },
    });
    aggregateMovements.mockResolvedValue({ _sum: { amount: null } });

    await expect(service.getBalance('account-id')).resolves.toMatchObject({
      balance: 0,
    });
  });

  it('returns not found when the account does not exist', async () => {
    findFinancialAccount.mockResolvedValue(null);

    await expect(service.getBalance('unknown-account-id')).rejects.toThrow(
      'Financial account not found',
    );
    expect(aggregateMovements).not.toHaveBeenCalled();
  });

  it('converts every account balance using the latest available quotes', async () => {
    const accounts = [
      {
        id: 'ars-account',
        isActive: true,
        accountHolder: { id: 'holder-1', name: 'Banco A' },
        financialAccountType: { id: 'type-1', name: 'Savings' },
        currency: { id: 'ars', code: 'ARS', name: 'Peso', symbol: '$' },
      },
      {
        id: 'usd-account',
        isActive: true,
        accountHolder: { id: 'holder-2', name: 'Banco B' },
        financialAccountType: { id: 'type-2', name: 'Savings' },
        currency: { id: 'usd', code: 'USD', name: 'Dollar', symbol: 'U$S' },
      },
      {
        id: 'btc-account',
        isActive: true,
        accountHolder: { id: 'holder-3', name: 'Exchange' },
        financialAccountType: { id: 'type-3', name: 'Wallet' },
        currency: { id: 'btc', code: 'BTC', name: 'Bitcoin', symbol: '₿' },
      },
    ];
    const btcQuoteDate = new Date('2026-11-27T00:00:00.000Z');
    const usdArsDate = new Date('2026-11-27T00:00:00.000Z');
    findFinancialAccounts.mockResolvedValue(accounts);
    groupMovements.mockResolvedValue([
      { financialAccountId: 'ars-account', _sum: { amount: 200 } },
      { financialAccountId: 'usd-account', _sum: { amount: 10 } },
      { financialAccountId: 'btc-account', _sum: { amount: 0.5 } },
    ]);
    findLatestBlueDollarRate.mockResolvedValue({
      date: usdArsDate,
      usdArsBuy: 1000,
    });
    groupLatestCurrencyQuoteDates.mockResolvedValue([
      { currencyId: 'btc', _max: { date: btcQuoteDate } },
    ]);
    findCurrencyQuotes.mockResolvedValue([
      { currencyId: 'btc', date: btcQuoteDate, usdValue: 60000 },
    ]);

    const result = await service.getAllBalances();

    expect(result.accounts).toEqual([
      expect.objectContaining({
        financialAccountId: 'ars-account',
        balance: 200,
        balanceArs: 200,
        balanceUsd: 0.2,
      }),
      expect.objectContaining({
        financialAccountId: 'usd-account',
        balance: 10,
        balanceArs: 10000,
        balanceUsd: 10,
      }),
      expect.objectContaining({
        financialAccountId: 'btc-account',
        balance: 0.5,
        balanceArs: 30000000,
        balanceUsd: 30000,
      }),
    ]);
    expect(result.totals).toEqual({
      ars: 30010200,
      usd: 30010.2,
    });
    expect(groupMovements).toHaveBeenCalledWith({
      by: ['financialAccountId'],
      where: {
        financialAccountId: {
          in: ['ars-account', 'usd-account', 'btc-account'],
        },
      },
      _sum: { amount: true },
    });
    expect(findLatestBlueDollarRate).toHaveBeenCalledWith({
      where: { date: { lte: expect.any(Date) } },
      orderBy: { date: 'desc' },
      select: { date: true, usdArsBuy: true },
    });
  });

  it('returns zero totals without requiring exchange rates when there are no accounts', async () => {
    findFinancialAccounts.mockResolvedValue([]);

    await expect(service.getAllBalances()).resolves.toMatchObject({
      accounts: [],
      totals: { ars: 0, usd: 0 },
      exchangeRates: null,
    });
    expect(groupMovements).not.toHaveBeenCalled();
    expect(findLatestBlueDollarRate).not.toHaveBeenCalled();
  });

  it('fails explicitly when the USD/ARS quote is missing', async () => {
    findFinancialAccounts.mockResolvedValue([
      {
        id: 'ars-account',
        currency: { id: 'ars', code: 'ARS' },
      },
    ]);
    groupMovements.mockResolvedValue([]);
    findLatestBlueDollarRate.mockResolvedValue(null);
    groupLatestCurrencyQuoteDates.mockResolvedValue([]);

    await expect(service.getAllBalances()).rejects.toThrow(
      'No USD/ARS buy quote is available for the valuation date',
    );
  });

  it('creates an account after validating all related records', async () => {
    findAccountHolder.mockResolvedValue({ id: 'holder-id' });
    findAccountType.mockResolvedValue({ id: 'type-id' });
    findCurrency.mockResolvedValue({ id: 'currency-id' });
    const account = { id: 'account-id' };
    create.mockResolvedValue(account);

    await expect(
      service.add({
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'currency-id',
      }),
    ).resolves.toEqual(account);
    expect(create).toHaveBeenCalledWith({
      data: {
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'currency-id',
      },
      include: {
        accountHolder: true,
        financialAccountType: true,
        currency: true,
      },
    });
  });

  it('updates account relations and active status after validating references', async () => {
    findFinancialAccount.mockResolvedValue({
      id: 'account-id',
      currencyId: 'currency-id',
      _count: { movements: 0 },
    });
    findAccountHolder.mockResolvedValue({ id: 'holder-id' });
    findAccountType.mockResolvedValue({ id: 'type-id' });
    findCurrency.mockResolvedValue({ id: 'currency-id' });
    const updatedAccount = { id: 'account-id', isActive: false };
    update.mockResolvedValue(updatedAccount);

    await expect(
      service.update('account-id', {
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'currency-id',
        isActive: false,
      }),
    ).resolves.toEqual(updatedAccount);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'account-id' },
      data: {
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'currency-id',
        isActive: false,
      },
      include: {
        accountHolder: true,
        financialAccountType: true,
        currency: true,
      },
    });
  });

  it('rejects a currency change when movements exist', async () => {
    findFinancialAccount.mockResolvedValue({
      id: 'account-id',
      currencyId: 'old-currency-id',
      _count: { movements: 2 },
    });

    await expect(
      service.update('account-id', {
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'new-currency-id',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(update).not.toHaveBeenCalled();
    expect(findCurrency).not.toHaveBeenCalled();
  });

  it('allows changing currency when the account has no movements', async () => {
    findFinancialAccount.mockResolvedValue({
      id: 'account-id',
      currencyId: 'old-currency-id',
      _count: { movements: 0 },
    });
    findAccountHolder.mockResolvedValue({ id: 'holder-id' });
    findAccountType.mockResolvedValue({ id: 'type-id' });
    findCurrency.mockResolvedValue({ id: 'new-currency-id' });
    update.mockResolvedValue({ id: 'account-id', currencyId: 'new-currency-id' });

    await expect(
      service.update('account-id', {
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'new-currency-id',
      }),
    ).resolves.toMatchObject({ currencyId: 'new-currency-id' });
  });

  it('allows changing account holder and type when movements exist', async () => {
    findFinancialAccount.mockResolvedValue({
      id: 'account-id',
      currencyId: 'currency-id',
      _count: { movements: 2 },
    });
    findAccountHolder.mockResolvedValue({ id: 'holder-id' });
    findAccountType.mockResolvedValue({ id: 'type-id' });
    findCurrency.mockResolvedValue({ id: 'currency-id' });
    update.mockResolvedValue({ id: 'account-id', accountHolderId: 'holder-id' });

    await expect(
      service.update('account-id', {
        accountHolderId: 'holder-id',
        financialAccountTypeId: 'type-id',
        currencyId: 'currency-id',
      }),
    ).resolves.toMatchObject({ accountHolderId: 'holder-id' });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          accountHolderId: 'holder-id',
          financialAccountTypeId: 'type-id',
          currencyId: 'currency-id',
        }),
      }),
    );
  });
});
