import { Test, TestingModule } from '@nestjs/testing';
import { AccountHolderService } from './account-holder.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';

describe('AccountHolderService', () => {
  let service: AccountHolderService;
  const create = jest.fn();
  const remove = jest.fn();
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const findFinancialAccounts = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    create.mockReset();
    remove.mockReset();
    findMany.mockReset();
    findUnique.mockReset();
    findFinancialAccounts.mockReset();
    update.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountHolderService,
        {
          provide: PrismaService,
          useValue: {
            accountHolder: {
              create,
              delete: remove,
              findMany,
              findUnique,
              update,
            },
            financialAccount: { findMany: findFinancialAccounts },
          },
        },
      ],
    }).compile();

    service = module.get<AccountHolderService>(AccountHolderService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns account holders with their total movement counts', async () => {
    findMany.mockResolvedValue([
      { id: 'holder-id', name: 'Ada Lovelace' },
      { id: 'empty-holder-id', name: 'Grace Hopper' },
    ]);
    findFinancialAccounts.mockResolvedValue([
      { accountHolderId: 'holder-id', _count: { movements: 2 } },
      { accountHolderId: 'holder-id', _count: { movements: 3 } },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      { id: 'holder-id', name: 'Ada Lovelace', movementCount: 5 },
      { id: 'empty-holder-id', name: 'Grace Hopper', movementCount: 0 },
    ]);
  });

  it('finds an account holder by id', async () => {
    const accountHolder = { id: 'holder-id', name: 'Ada Lovelace' };
    findUnique.mockResolvedValue(accountHolder);

    await expect(service.findById('holder-id')).resolves.toEqual(accountHolder);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'holder-id' } });
  });

  it('throws when the account holder does not exist', async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.findById('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates an account holder with a trimmed name', async () => {
    const accountHolder = { id: 'holder-id', name: 'Ada Lovelace' };
    create.mockResolvedValue(accountHolder);

    await expect(service.create({ name: '  Ada Lovelace  ' })).resolves.toEqual(
      accountHolder,
    );
    expect(create).toHaveBeenCalledWith({
      data: { name: 'Ada Lovelace' },
    });
  });

  it('rejects an empty name', async () => {
    await expect(service.create({ name: '  ' })).rejects.toThrow(
      BadRequestException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('updates an account holder with a trimmed name', async () => {
    const existingAccountHolder = { id: 'holder-id', name: 'Ada Lovelace' };
    const updatedAccountHolder = { id: 'holder-id', name: 'Ada Byron' };
    findUnique.mockResolvedValue(existingAccountHolder);
    update.mockResolvedValue(updatedAccountHolder);

    await expect(
      service.update('holder-id', { name: '  Ada Byron  ' }),
    ).resolves.toEqual(updatedAccountHolder);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'holder-id' },
      data: { name: 'Ada Byron' },
    });
  });

  it('rejects an empty updated name', async () => {
    await expect(service.update('holder-id', { name: '  ' })).rejects.toThrow(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('does not update a missing account holder', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.update('missing-id', { name: 'Ada Byron' }),
    ).rejects.toThrow(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it('propagates database errors to the global exception filter', async () => {
    const databaseError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: 'test',
      },
    );
    create.mockRejectedValue(databaseError);

    await expect(service.create({ name: 'Ada Lovelace' })).rejects.toBe(
      databaseError,
    );
  });

  it('deletes an account holder by id', async () => {
    const accountHolder = { id: 'holder-id', name: 'Ada Lovelace' };
    remove.mockResolvedValue(accountHolder);

    await expect(service.remove('holder-id')).resolves.toEqual(accountHolder);
    expect(remove).toHaveBeenCalledWith({ where: { id: 'holder-id' } });
  });
});
