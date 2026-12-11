import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ExpenseService } from './expense.service';

describe('ExpenseService', () => {
  let service: ExpenseService;
  const findFinancialAccount = jest.fn();
  const findCategory = jest.fn();
  const findMovementType = jest.fn();
  const createMovement = jest.fn();
  const aggregateBalance = jest.fn();
  const groupExpenseNames = jest.fn();
  const transaction = {
    financialAccount: { findUnique: findFinancialAccount },
    category: { findUnique: findCategory },
    movementType: { findUnique: findMovementType },
    movement: { create: createMovement, aggregate: aggregateBalance },
  };
  const prismaTransaction = jest.fn();

  beforeEach(async () => {
    findFinancialAccount.mockReset();
    findCategory.mockReset();
    findMovementType.mockReset();
    createMovement.mockReset();
    aggregateBalance.mockReset();
    groupExpenseNames.mockReset();
    aggregateBalance.mockResolvedValue({ _sum: { amount: 1250 } });
    prismaTransaction.mockReset();
    prismaTransaction.mockImplementation((callback) => callback(transaction));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExpenseService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: prismaTransaction,
            expense: { findMany: jest.fn(), groupBy: groupExpenseNames },
          },
        },
      ],
    }).compile();

    service = module.get<ExpenseService>(ExpenseService);
  });

  it('returns distinct prior expense names matching a trimmed search', async () => {
    groupExpenseNames.mockResolvedValue([
      { name: 'Compra de supermercado' },
      { name: 'Compra de ropa' },
    ]);

    await expect(service.findSuggestions('  Compra ')).resolves.toEqual([
      'Compra de supermercado',
      'Compra de ropa',
    ]);

    expect(groupExpenseNames).toHaveBeenCalledWith({
      by: ['name'],
      where: { name: { contains: 'Compra' } },
      orderBy: { name: 'asc' },
      take: 8,
    });
  });

  it('does not query the database for searches shorter than two characters', async () => {
    await expect(service.findSuggestions(' a ')).resolves.toEqual([]);
    expect(groupExpenseNames).not.toHaveBeenCalled();
  });

  it('creates an expense as a negative movement and requires its category', async () => {
    findFinancialAccount.mockResolvedValue({ id: 'account-id' });
    findCategory.mockResolvedValue({ id: 'category-id', name: 'Supermercado' });
    findMovementType.mockResolvedValue({ id: 'expense-type-id' });
    const result = {
      id: 'movement-id',
      amount: -1250,
      expense: {
        name: 'Compra supermercado',
        category: { id: 'category-id', name: 'Supermercado' },
      },
    };
    createMovement.mockResolvedValue(result);

    await expect(
      service.add({
        financialAccountId: 'account-id',
        categoryId: 'category-id',
        name: 'Compra supermercado',
        amount: 1250,
        date: '2026-11-26T12:00:00.000Z',
      }),
    ).resolves.toEqual(result);

    expect(createMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          financialAccountId: 'account-id',
          movementTypeId: 'expense-type-id',
          amount: -1250,
          expense: {
            create: {
              name: 'Compra supermercado',
              categoryId: 'category-id',
            },
          },
        }),
      }),
    );
    expect(aggregateBalance).toHaveBeenCalledWith({
      where: { financialAccountId: 'account-id' },
      _sum: { amount: true },
    });
  });

  it('rejects an expense that would make the account balance negative', async () => {
    findFinancialAccount.mockResolvedValue({ id: 'account-id' });
    findCategory.mockResolvedValue({ id: 'category-id', name: 'Supermercado' });
    findMovementType.mockResolvedValue({ id: 'expense-type-id' });
    aggregateBalance.mockResolvedValue({ _sum: { amount: 1249 } });

    await expect(
      service.add({
        financialAccountId: 'account-id',
        categoryId: 'category-id',
        name: 'Compra supermercado',
        amount: 1250,
        date: '2026-11-26T12:00:00.000Z',
      }),
    ).rejects.toThrow('Saldo insuficiente para completar este movimiento');
    expect(createMovement).not.toHaveBeenCalled();
  });

  it('rejects invalid expenses before writing to the database', async () => {
    await expect(
      service.add({
        financialAccountId: 'account-id',
        categoryId: '',
        name: 'Compra',
        amount: 100,
        date: '2026-11-26',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prismaTransaction).not.toHaveBeenCalled();
  });
});
