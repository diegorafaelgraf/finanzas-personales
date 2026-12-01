import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialAccountTypeService } from './financial-account-type.service';

describe('FinancialAccountTypeService', () => {
  let service: FinancialAccountTypeService;
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const create = jest.fn();
  const deleteRecord = jest.fn();
  const update = jest.fn();

  beforeEach(async () => {
    findMany.mockReset();
    findUnique.mockReset();
    create.mockReset();
    deleteRecord.mockReset();
    update.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialAccountTypeService,
        {
          provide: PrismaService,
          useValue: {
            financialAccountType: {
              findMany,
              findUnique,
              create,
              delete: deleteRecord,
              update,
            },
          },
        },
      ],
    }).compile();

    service = module.get<FinancialAccountTypeService>(
      FinancialAccountTypeService,
    );
  });

  it('returns all financial account types', async () => {
    const financialAccountTypes = [{ id: 'type-id', name: 'Cash' }];
    findMany.mockResolvedValue(financialAccountTypes);

    await expect(service.findAll()).resolves.toEqual(financialAccountTypes);
    expect(findMany).toHaveBeenCalledWith();
  });

  it('returns a financial account type by id', async () => {
    const financialAccountType = { id: 'type-id', name: 'Cash' };
    findUnique.mockResolvedValue(financialAccountType);

    await expect(service.findById('type-id')).resolves.toEqual(
      financialAccountType,
    );
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'type-id' } });
  });

  it('throws when the financial account type does not exist', async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.findById('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('adds a financial account type with a trimmed name', async () => {
    const financialAccountType = { id: 'type-id', name: 'Cash' };
    create.mockResolvedValue(financialAccountType);

    await expect(service.add({ name: '  Cash  ' })).resolves.toEqual(
      financialAccountType,
    );
    expect(create).toHaveBeenCalledWith({ data: { name: 'Cash' } });
  });

  it('rejects an empty name', async () => {
    await expect(service.add({ name: '  ' })).rejects.toThrow(
      BadRequestException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('updates a financial account type with a trimmed name', async () => {
    const existingType = { id: 'type-id', name: 'Cash' };
    const updatedType = { id: 'type-id', name: 'Checking' };
    findUnique.mockResolvedValue(existingType);
    update.mockResolvedValue(updatedType);

    await expect(
      service.update('type-id', { name: '  Checking  ' }),
    ).resolves.toEqual(updatedType);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'type-id' },
      data: { name: 'Checking' },
    });
  });

  it('rejects an empty updated name', async () => {
    await expect(
      service.update('type-id', { name: '  ' }),
    ).rejects.toThrow(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('does not update a missing financial account type', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.update('missing-id', { name: 'Checking' }),
    ).rejects.toThrow(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it('deletes a financial account type by id', async () => {
    const financialAccountType = { id: 'type-id', name: 'Cash' };
    deleteRecord.mockResolvedValue(financialAccountType);

    await expect(service.delete('type-id')).resolves.toEqual(
      financialAccountType,
    );
    expect(deleteRecord).toHaveBeenCalledWith({ where: { id: 'type-id' } });
  });
});
