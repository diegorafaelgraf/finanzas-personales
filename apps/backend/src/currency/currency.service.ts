import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCurrencyDto } from './dto/create-currency.dto';
import { UpdateCurrencyDto } from './dto/update-currency.dto';

@Injectable()
export class CurrencyService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const valuationDate = new Date();
    const [currencies, financialAccounts, latestQuoteDates] = await Promise.all(
      [
        this.prisma.currency.findMany({
          include: { currencyType: true },
          orderBy: { code: 'asc' },
        }),
        this.prisma.financialAccount.findMany({
          select: {
            currencyId: true,
            _count: { select: { movements: true } },
          },
        }),
        this.prisma.dollarCurrencyQuote.groupBy({
          by: ['currencyId'],
          where: { date: { lte: valuationDate } },
          _max: { date: true },
        }),
      ],
    );

    const movementCounts = new Map<string, number>();
    for (const account of financialAccounts) {
      movementCounts.set(
        account.currencyId,
        (movementCounts.get(account.currencyId) ?? 0) +
          account._count.movements,
      );
    }

    const quoteDates = new Map(
      latestQuoteDates.flatMap(({ currencyId, _max }) =>
        _max.date ? [[currencyId, _max.date] as const] : [],
      ),
    );

    return currencies.map((currency) => ({
      ...currency,
      movementCount: movementCounts.get(currency.id) ?? 0,
      usdQuoteDate: quoteDates.get(currency.id)?.toISOString() ?? null,
    }));
  }

  async findById(id: string) {
    const currency = await this.prisma.currency.findUnique({
      where: { id },
      include: { currencyType: true },
    });
    if (!currency) {
      throw new NotFoundException('Currency not found');
    }
    return currency;
  }

  async add(dto: CreateCurrencyDto) {
    const currencyTypeId = this.requiredString(dto?.currencyTypeId);
    const code = this.requiredString(dto?.code);
    const name = this.requiredString(dto?.name);
    const symbol = this.requiredString(dto?.symbol);

    const currencyType = await this.prisma.currencyType.findUnique({
      where: { id: currencyTypeId },
      select: { id: true },
    });
    if (!currencyType) {
      throw new NotFoundException('Currency type not found');
    }

    return this.prisma.currency.create({
      data: { currencyTypeId, code, name, symbol },
      include: { currencyType: true },
    });
  }

  async update(id: string, dto: UpdateCurrencyDto) {
    const currencyTypeId = this.requiredString(dto?.currencyTypeId);
    const code = this.requiredString(dto?.code);
    const name = this.requiredString(dto?.name);
    const symbol = this.requiredString(dto?.symbol);

    await this.findById(id);
    const accounts = await this.prisma.financialAccount.findMany({
      where: { currencyId: id },
      select: { _count: { select: { movements: true } } },
    });
    if (accounts.some(({ _count }) => _count.movements > 0)) {
      throw new BadRequestException(
        'A financial asset with movements cannot be modified',
      );
    }

    const currencyType = await this.prisma.currencyType.findUnique({
      where: { id: currencyTypeId },
      select: { id: true },
    });
    if (!currencyType) {
      throw new NotFoundException('Currency type not found');
    }

    return this.prisma.currency.update({
      where: { id },
      data: { currencyTypeId, code, name, symbol },
      include: { currencyType: true },
    });
  }

  async delete(id: string) {
    return this.prisma.currency.delete({ where: { id } });
  }

  private requiredString(value: unknown) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException('All currency fields are required');
    }
    return value.trim();
  }
}
