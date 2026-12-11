import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { assertSufficientBalance } from '../financial-account/sufficient-balance';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';

@Injectable()
export class ExpenseService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.expense.findMany({
      include: {
        category: true,
        movement: {
          include: {
            financialAccount: true,
          },
        },
      },
      orderBy: {
        movement: { date: 'desc' },
      },
    });
  }

  async findSuggestions(query: string) {
    const search = query.trim();
    if (search.length < 2) return [];

    const expenses = await this.prisma.expense.groupBy({
      by: ['name'],
      where: { name: { contains: search } },
      orderBy: { name: 'asc' },
      take: 8,
    });

    return expenses.map(({ name }) => name);
  }

  async add(createExpenseDto: CreateExpenseDto) {
    const name = createExpenseDto?.name;
    const amount = createExpenseDto?.amount;
    const date = new Date(createExpenseDto?.date);
    const financialAccountId = createExpenseDto?.financialAccountId;
    const categoryId = createExpenseDto?.categoryId;

    if (typeof name !== 'string' || name.trim().length === 0) {
      throw new BadRequestException('Name must be a non-empty string');
    }
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Amount must be a positive number');
    }
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Date must be a valid ISO date');
    }
    if (
      typeof financialAccountId !== 'string' ||
      financialAccountId.trim().length === 0 ||
      typeof categoryId !== 'string' ||
      categoryId.trim().length === 0
    ) {
      throw new BadRequestException(
        'Financial account and category are required',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const [financialAccount, category, movementType] = await Promise.all([
        transaction.financialAccount.findUnique({
          where: { id: financialAccountId },
          select: { id: true },
        }),
        transaction.category.findUnique({ where: { id: categoryId } }),
        transaction.movementType.findUnique({ where: { code: 'EXPENSE' } }),
      ]);

      if (!financialAccount) {
        throw new NotFoundException('Financial account not found');
      }
      if (!category) {
        throw new NotFoundException('Category not found');
      }
      if (!movementType) {
        throw new InternalServerErrorException(
          'Expense movement type is not configured',
        );
      }

      await assertSufficientBalance(
        transaction.movement.aggregate({
          where: { financialAccountId },
          _sum: { amount: true },
        }),
        amount,
      );

      return transaction.movement.create({
        data: {
          financialAccountId,
          movementTypeId: movementType.id,
          date,
          amount: -amount,
          expense: {
            create: {
              name: name.trim(),
              categoryId,
            },
          },
        },
        include: {
          expense: { include: { category: true } },
          movementType: true,
        },
      });
    });
  }
}
