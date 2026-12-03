import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { CurrencyTypeService } from './currency-type.service';

describe('CurrencyTypeService', () => {
  let service: CurrencyTypeService;
  const findCurrencyTypes = jest.fn();
  const findCurrencyType = jest.fn();
  const findFinancialAccounts = jest.fn();
  const create = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    findCurrencyTypes.mockReset();
    findCurrencyType.mockReset();
    findFinancialAccounts.mockReset();
    create.mockReset();
    update.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CurrencyTypeService,
        {
          provide: PrismaService,
          useValue: {
            financialAccount: { findMany: findFinancialAccounts },
            currencyType: {
              findMany: findCurrencyTypes,
              findUnique: findCurrencyType,
              create,
              update,
              delete: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<CurrencyTypeService>(CurrencyTypeService);
  });

  it('returns currency types with their total movement counts', async () => {
    findCurrencyTypes.mockResolvedValue([
      { id: 'fiat-id', name: 'Fiat' },
      { id: 'crypto-id', name: 'Crypto' },
    ]);
    findFinancialAccounts.mockResolvedValue([
      { currency: { currencyTypeId: 'fiat-id' }, _count: { movements: 2 } },
      { currency: { currencyTypeId: 'fiat-id' }, _count: { movements: 3 } },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      { id: 'fiat-id', name: 'Fiat', movementCount: 5 },
      { id: 'crypto-id', name: 'Crypto', movementCount: 0 },
    ]);
  });

  it('creates a currency type with a trimmed name', async () => {
    const currencyType = { id: 'type-id', name: 'Fiat' };
    create.mockResolvedValue(currencyType);

    await expect(service.add({ name: ' Fiat ' })).resolves.toEqual(
      currencyType,
    );
    expect(create).toHaveBeenCalledWith({ data: { name: 'Fiat' } });
  });

  it('rejects an empty name', async () => {
    await expect(service.add({ name: ' ' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('updates a currency type when none of its accounts have movements', async () => {
    findCurrencyType.mockResolvedValue({ id: 'type-id', name: 'Fiat' });
    findFinancialAccounts.mockResolvedValue([{ _count: { movements: 0 } }]);
    const updatedType = { id: 'type-id', name: 'Digital assets' };
    update.mockResolvedValue(updatedType);

    await expect(
      service.update('type-id', { name: ' Digital assets ' }),
    ).resolves.toEqual(updatedType);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'type-id' },
      data: { name: 'Digital assets' },
    });
  });

  it('rejects a currency type update when any associated account has movements', async () => {
    findCurrencyType.mockResolvedValue({ id: 'type-id', name: 'Fiat' });
    findFinancialAccounts.mockResolvedValue([
      { _count: { movements: 0 } },
      { _count: { movements: 1 } },
    ]);

    await expect(
      service.update('type-id', { name: 'Digital assets' }),
    ).rejects.toThrow(
      'A currency type with financial movements cannot be modified',
    );
    expect(update).not.toHaveBeenCalled();
  });
});
