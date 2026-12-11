import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { MovementService } from './movement.service';

describe('MovementService', () => {
  let service: MovementService;
  const findAccount = jest.fn();
  const findAccounts = jest.fn();
  const findMovementType = jest.fn();
  const createMovement = jest.fn();
  const aggregateBalance = jest.fn();
  const findMovementForDeletion = jest.fn();
  const deleteMovement = jest.fn();
  const findFinancialAccountWithMovements = jest.fn();
  const findIncomeDescriptions = jest.fn();
  const transaction = {
    financialAccount: { findMany: findAccounts, findUnique: findAccount },
    movementType: { findUnique: findMovementType },
    movement: {
      create: createMovement,
      aggregate: aggregateBalance,
      findUnique: findMovementForDeletion,
      delete: deleteMovement,
    },
  };
  const prismaTransaction = jest.fn();

  beforeEach(async () => {
    findAccount.mockReset();
    findAccounts.mockReset();
    findFinancialAccountWithMovements.mockReset();
    findMovementType.mockReset();
    createMovement.mockReset();
    aggregateBalance.mockReset();
    aggregateBalance.mockResolvedValue({ _sum: { amount: 1000 } });
    findMovementForDeletion.mockReset();
    deleteMovement.mockReset();
    findIncomeDescriptions.mockReset();
    prismaTransaction.mockReset();
    prismaTransaction.mockImplementation((callback) => callback(transaction));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovementService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: prismaTransaction,
            movement: { findMany: findIncomeDescriptions },
            financialAccount: {
              findUnique: findFinancialAccountWithMovements,
            },
          },
        },
      ],
    }).compile();

    service = module.get<MovementService>(MovementService);
  });

  it('returns distinct prior income descriptions matching a trimmed search', async () => {
    findIncomeDescriptions.mockResolvedValue([
      { description: 'Sueldo mensual' },
      { description: 'Sueldo extra' },
    ]);

    await expect(service.findIncomeSuggestions('  Sueldo ')).resolves.toEqual([
      'Sueldo mensual',
      'Sueldo extra',
    ]);

    expect(findIncomeDescriptions).toHaveBeenCalledWith({
      where: {
        movementType: { is: { code: 'INCOME' } },
        description: { contains: 'Sueldo' },
      },
      select: { description: true },
      distinct: ['description'],
      orderBy: { description: 'asc' },
      take: 8,
    });
  });

  it('does not query the database for income searches shorter than two characters', async () => {
    await expect(service.findIncomeSuggestions(' a ')).resolves.toEqual([]);
    expect(findIncomeDescriptions).not.toHaveBeenCalled();
  });

  it('returns account movements newest first with type and expense category details', async () => {
    const movements = [
      {
        id: 'movement-id',
        amount: -120,
        movementType: { code: 'EXPENSE' },
        expense: { name: 'Groceries', category: { name: 'Food' } },
      },
    ];
    findFinancialAccountWithMovements.mockResolvedValue({
      id: 'account-id',
      movements,
    });

    await expect(
      service.findByFinancialAccountId('account-id'),
    ).resolves.toEqual(movements);
    expect(findFinancialAccountWithMovements).toHaveBeenCalledWith({
      where: { id: 'account-id' },
      select: {
        id: true,
        movements: {
          include: {
            movementType: true,
            expense: { include: { category: true } },
          },
          orderBy: { date: 'desc' },
        },
      },
    });
  });

  it('returns not found when the financial account does not exist', async () => {
    findFinancialAccountWithMovements.mockResolvedValue(null);

    await expect(
      service.findByFinancialAccountId('unknown-account-id'),
    ).rejects.toThrow('Financial account not found');
  });

  it.each(['EXPENSE', 'INCOME'])(
    'deletes a current-month %s movement',
    async (code) => {
      const movement = {
        date: new Date(),
        movementType: { code },
      };
      findMovementForDeletion.mockResolvedValue(movement);
      deleteMovement.mockResolvedValue({ id: 'movement-id' });

      await expect(service.delete('movement-id')).resolves.toEqual({
        id: 'movement-id',
      });

      expect(findMovementForDeletion).toHaveBeenCalledWith({
        where: { id: 'movement-id' },
        select: {
          date: true,
          movementType: { select: { code: true } },
        },
      });
      expect(deleteMovement).toHaveBeenCalledWith({
        where: { id: 'movement-id' },
      });
    },
  );

  it('uses the Argentina calendar month instead of UTC at the month boundary', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-01T02:30:00.000Z'));
    findMovementForDeletion.mockResolvedValue({
      date: new Date('2026-12-01T02:15:00.000Z'),
      movementType: { code: 'EXPENSE' },
    });
    deleteMovement.mockResolvedValue({ id: 'movement-id' });

    try {
      await expect(service.delete('movement-id')).resolves.toEqual({
        id: 'movement-id',
      });
    } finally {
      jest.useRealTimers();
    }

    expect(deleteMovement).toHaveBeenCalledWith({
      where: { id: 'movement-id' },
    });
  });

  it.each(['ADJUSTMENT', 'TRANSFER', 'SALE'])(
    'rejects deleting a %s movement',
    async (code) => {
      findMovementForDeletion.mockResolvedValue({
        date: new Date(),
        movementType: { code },
      });

      await expect(service.delete('movement-id')).rejects.toThrow(
        BadRequestException,
      );
      expect(deleteMovement).not.toHaveBeenCalled();
    },
  );

  it('rejects deleting a movement outside the current Argentina calendar month', async () => {
    findMovementForDeletion.mockResolvedValue({
      date: new Date('2000-01-15T12:00:00.000Z'),
      movementType: { code: 'EXPENSE' },
    });

    await expect(service.delete('movement-id')).rejects.toThrow(
      'Only expenses and incomes from the current month can be deleted',
    );
    expect(deleteMovement).not.toHaveBeenCalled();
  });

  it('returns not found when the movement to delete does not exist', async () => {
    findMovementForDeletion.mockResolvedValue(null);

    await expect(service.delete('unknown-movement-id')).rejects.toThrow(
      NotFoundException,
    );
    expect(deleteMovement).not.toHaveBeenCalled();
  });

  it.each([25, -25])(
    'creates an adjustment with signed amount %s',
    async (amount) => {
      findAccount.mockResolvedValue({ id: 'account-id' });
      findMovementType.mockResolvedValue({ id: 'adjustment-type-id' });
      createMovement.mockResolvedValue({ id: 'adjustment-id' });

      await service.createAdjustment({
        financialAccountId: 'account-id',
        amount,
        date: '2026-11-27T12:00:00.000Z',
      });

      expect(findMovementType).toHaveBeenCalledWith({
        where: { code: 'ADJUSTMENT' },
      });
      expect(createMovement).toHaveBeenCalledWith({
        data: {
          financialAccountId: 'account-id',
          movementTypeId: 'adjustment-type-id',
          date: new Date('2026-11-27T12:00:00.000Z'),
          amount,
        },
        include: { movementType: true },
      });
    },
  );

  it('rejects a zero adjustment amount', async () => {
    await expect(
      service.createAdjustment({
        financialAccountId: 'account-id',
        amount: 0,
        date: '2026-11-27T12:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prismaTransaction).not.toHaveBeenCalled();
  });

  it('creates an income with a trimmed description', async () => {
    findAccount.mockResolvedValue({ id: 'account-id' });
    findMovementType.mockResolvedValue({ id: 'income-type-id' });
    createMovement.mockResolvedValue({ id: 'income-id' });

    await service.createIncome({
      financialAccountId: 'account-id',
      amount: 250,
      date: '2026-11-27T12:00:00.000Z',
      description: '  Sueldo  ',
    });

    expect(createMovement).toHaveBeenCalledWith({
      data: {
        financialAccountId: 'account-id',
        movementTypeId: 'income-type-id',
        date: new Date('2026-11-27T12:00:00.000Z'),
        amount: 250,
        description: 'Sueldo',
      },
      include: { movementType: true },
    });
  });

  it.each(['', '   ', 'x'.repeat(121)])(
    'rejects an invalid income description',
    async (description) => {
      await expect(
        service.createIncome({
          financialAccountId: 'account-id',
          amount: 250,
          date: '2026-11-27T12:00:00.000Z',
          description,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prismaTransaction).not.toHaveBeenCalled();
    },
  );

  it('rejects a negative adjustment that exceeds the account balance', async () => {
    findAccount.mockResolvedValue({ id: 'account-id' });
    findMovementType.mockResolvedValue({ id: 'adjustment-type-id' });
    aggregateBalance.mockResolvedValue({ _sum: { amount: 24 } });

    await expect(
      service.createAdjustment({
        financialAccountId: 'account-id',
        amount: -25,
        date: '2026-11-27T12:00:00.000Z',
      }),
    ).rejects.toThrow('Saldo insuficiente para completar este movimiento');
    expect(createMovement).not.toHaveBeenCalled();
  });

  it('creates both transfer movements with opposite amounts and a shared operation id', async () => {
    findAccounts.mockResolvedValue([
      { id: 'source-id', currencyId: 'currency-id' },
      { id: 'destination-id', currencyId: 'currency-id' },
    ]);
    findMovementType.mockResolvedValue({ id: 'transfer-type-id' });
    createMovement
      .mockResolvedValueOnce({ id: 'outgoing-id' })
      .mockResolvedValueOnce({ id: 'incoming-id' });

    await expect(
      service.createTransfer({
        sourceFinancialAccountId: 'source-id',
        destinationFinancialAccountId: 'destination-id',
        amount: 500,
        date: '2026-11-26T12:00:00.000Z',
      }),
    ).resolves.toEqual([{ id: 'outgoing-id' }, { id: 'incoming-id' }]);

    const [outgoing, incoming] = createMovement.mock.calls.map(
      ([input]) => input,
    );
    expect(outgoing.data.amount).toBe(-500);
    expect(incoming.data.amount).toBe(500);
    expect(outgoing.data.operationId).toBe(incoming.data.operationId);
    expect(outgoing.data.movementTypeId).toBe('transfer-type-id');
  });

  it('rejects a transfer that exceeds the source account balance', async () => {
    findAccounts.mockResolvedValue([
      { id: 'source-id', currencyId: 'currency-id' },
      { id: 'destination-id', currencyId: 'currency-id' },
    ]);
    findMovementType.mockResolvedValue({ id: 'transfer-type-id' });
    aggregateBalance.mockResolvedValue({ _sum: { amount: 499 } });

    await expect(
      service.createTransfer({
        sourceFinancialAccountId: 'source-id',
        destinationFinancialAccountId: 'destination-id',
        amount: 500,
        date: '2026-11-26T12:00:00.000Z',
      }),
    ).rejects.toThrow('Saldo insuficiente para completar este movimiento');
    expect(createMovement).not.toHaveBeenCalled();
  });

  it('creates sale movements with different amounts and one shared operation id', async () => {
    findAccounts.mockResolvedValue([
      { id: 'source-id', currencyId: 'crypto-id' },
      { id: 'destination-id', currencyId: 'fiat-id' },
    ]);
    findMovementType.mockResolvedValue({ id: 'sale-type-id' });
    createMovement
      .mockResolvedValueOnce({ id: 'sold-id' })
      .mockResolvedValueOnce({ id: 'received-id' });

    await service.createSale({
      sourceFinancialAccountId: 'source-id',
      destinationFinancialAccountId: 'destination-id',
      sourceAmount: 0.25,
      destinationAmount: 15000,
      date: '2026-11-26T12:00:00.000Z',
    });

    const [sold, received] = createMovement.mock.calls.map(([input]) => input);
    expect(sold.data.amount).toBe(-0.25);
    expect(received.data.amount).toBe(15000);
    expect(sold.data.operationId).toBe(received.data.operationId);
    expect(sold.data.movementTypeId).toBe('sale-type-id');
  });

  it('rejects a sale that exceeds the source account balance', async () => {
    findAccounts.mockResolvedValue([
      { id: 'source-id', currencyId: 'crypto-id' },
      { id: 'destination-id', currencyId: 'fiat-id' },
    ]);
    findMovementType.mockResolvedValue({ id: 'sale-type-id' });
    aggregateBalance.mockResolvedValue({ _sum: { amount: 0.2 } });

    await expect(
      service.createSale({
        sourceFinancialAccountId: 'source-id',
        destinationFinancialAccountId: 'destination-id',
        sourceAmount: 0.25,
        destinationAmount: 15000,
        date: '2026-11-26T12:00:00.000Z',
      }),
    ).rejects.toThrow('Saldo insuficiente para completar este movimiento');
    expect(createMovement).not.toHaveBeenCalled();
  });
});
