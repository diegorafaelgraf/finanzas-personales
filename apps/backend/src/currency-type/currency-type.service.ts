import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCurrencyTypeDto } from './dto/create-currency-type.dto';
import { UpdateCurrencyTypeDto } from './dto/update-currency-type.dto';

@Injectable()
export class CurrencyTypeService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const [currencyTypes, financialAccounts] = await Promise.all([
      this.prisma.currencyType.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.financialAccount.findMany({
        select: {
          currency: { select: { currencyTypeId: true } },
          _count: { select: { movements: true } },
        },
      }),
    ]);

    const movementCounts = new Map<string, number>();
    for (const account of financialAccounts) {
      const currencyTypeId = account.currency.currencyTypeId;
      movementCounts.set(
        currencyTypeId,
        (movementCounts.get(currencyTypeId) ?? 0) + account._count.movements,
      );
    }

    return currencyTypes.map((currencyType) => ({
      ...currencyType,
      movementCount: movementCounts.get(currencyType.id) ?? 0,
    }));
  }

  async findById(id: string) {
    const currencyType = await this.prisma.currencyType.findUnique({
      where: { id },
    });
    if (!currencyType) {
      throw new NotFoundException('Currency type not found');
    }
    return currencyType;
  }

  async add(dto: CreateCurrencyTypeDto) {
    const name = this.requiredName(dto?.name);
    return this.prisma.currencyType.create({
      data: { name },
    });
  }

  async update(id: string, dto: UpdateCurrencyTypeDto) {
    const name = this.requiredName(dto?.name);
    await this.findById(id);

    const financialAccounts = await this.prisma.financialAccount.findMany({
      where: { currency: { currencyTypeId: id } },
      select: { _count: { select: { movements: true } } },
    });
    if (financialAccounts.some(({ _count }) => _count.movements > 0)) {
      throw new BadRequestException(
        'A currency type with financial movements cannot be modified',
      );
    }

    return this.prisma.currencyType.update({
      where: { id },
      data: { name },
    });
  }

  async delete(id: string) {
    return this.prisma.currencyType.delete({ where: { id } });
  }

  private requiredName(value: unknown) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException('Name must be a non-empty string');
    }
    return value.trim();
  }
}
