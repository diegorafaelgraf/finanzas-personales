import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryService } from './category.service';

describe('CategoryService', () => {
  let service: CategoryService;
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const create = jest.fn();
  const update = jest.fn();
  const deleteCategory = jest.fn();

  beforeEach(async () => {
    findMany.mockReset();
    findUnique.mockReset();
    create.mockReset();
    update.mockReset();
    deleteCategory.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoryService,
        {
          provide: PrismaService,
          useValue: {
            category: {
              findMany,
              findUnique,
              create,
              update,
              delete: deleteCategory,
            },
          },
        },
      ],
    }).compile();

    service = module.get<CategoryService>(CategoryService);
  });

  it('finds a category by id', async () => {
    const category = { id: 'category-id', name: 'Food' };
    findUnique.mockResolvedValue(category);

    await expect(service.findById('category-id')).resolves.toEqual(category);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'category-id' } });
  });

  it('returns not found when the category does not exist', async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.findById('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deletes a category by id', async () => {
    const category = { id: 'category-id', name: 'Food' };
    deleteCategory.mockResolvedValue(category);

    await expect(service.delete('category-id')).resolves.toEqual(category);
    expect(deleteCategory).toHaveBeenCalledWith({
      where: { id: 'category-id' },
    });
  });

  it('rejects an empty category name', async () => {
    await expect(service.add({ name: '  ' })).rejects.toThrow(
      BadRequestException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('updates a category with a trimmed name regardless of its movements', async () => {
    const category = { id: 'category-id', name: 'Food' };
    const updatedCategory = { id: 'category-id', name: 'Groceries' };
    findUnique.mockResolvedValue(category);
    update.mockResolvedValue(updatedCategory);

    await expect(
      service.update('category-id', { name: ' Groceries ' }),
    ).resolves.toEqual(updatedCategory);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'category-id' },
      data: { name: 'Groceries' },
    });
  });

  it('rejects updating a category that does not exist', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.update('missing-id', { name: 'Groceries' }),
    ).rejects.toThrow(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects an empty category name when updating', async () => {
    await expect(service.update('category-id', { name: '  ' })).rejects.toThrow(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });
});
