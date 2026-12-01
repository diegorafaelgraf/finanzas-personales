import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFinancialAccountDto } from './dto/create-financial-account.dto';
import { UpdateFinancialAccountDto } from './dto/update-financial-account.dto';

@Injectable()
export class FinancialAccountService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.financialAccount.findMany({
      include: {
        accountHolder: true,
        financialAccountType: true,
        currency: true,
        _count: { select: { movements: true } },
      },
    });
  }

  async findById(id: string) {
    const financialAccount = await this.prisma.financialAccount.findUnique({
      where: { id },
      include: {
        accountHolder: true,
        financialAccountType: true,
        currency: true,
      },
    });
    if (!financialAccount) {
      throw new NotFoundException('Financial account not found');
    }
    return financialAccount;
  }

  async getBalance(id: string) {
    const financialAccount = await this.prisma.financialAccount.findUnique({
      where: { id },
      select: {
        id: true,
        currency: {
          select: {
            id: true,
            code: true,
            name: true,
            symbol: true,
          },
        },
      },
    });

    if (!financialAccount) {
      throw new NotFoundException('Financial account not found');
    }

    const balance = await this.prisma.movement.aggregate({
      where: { financialAccountId: id },
      _sum: { amount: true },
    });

    return {
      financialAccountId: financialAccount.id,
      currency: financialAccount.currency,
      balance: balance._sum.amount ?? 0,
    };
  }

  async getAllBalances() {
    const valuationDate = new Date();
    const accounts = await this.findAll();

    if (accounts.length === 0) {
      return {
        valuationDate,
        exchangeRates: null,
        accounts: [],
        totals: { ars: 0, usd: 0 },
      };
    }

    const accountIds = accounts.map(({ id }) => id);
    const foreignCurrencyIds = [
      ...new Set(
        accounts
          .filter(
            ({ currency }) =>
              !['ARS', 'USD'].includes(currency.code.toUpperCase()),
          )
          .map(({ currency }) => currency.id),
      ),
    ];

    const [movementTotals, usdArsRate, latestCurrencyQuoteDates] =
      await Promise.all([
        this.prisma.movement.groupBy({
          by: ['financialAccountId'],
          where: { financialAccountId: { in: accountIds } },
          _sum: { amount: true },
        }),
        this.prisma.blueDollarRate.findFirst({
          where: { date: { lte: valuationDate } },
          orderBy: { date: 'desc' },
          select: { date: true, usdArsBuy: true },
        }),
        this.prisma.dollarCurrencyQuote.groupBy({
          by: ['currencyId'],
          where: {
            currencyId: { in: foreignCurrencyIds },
            date: { lte: valuationDate },
          },
          _max: { date: true },
        }),
      ]);

    if (!usdArsRate) {
      throw new NotFoundException(
        'No USD/ARS buy quote is available for the valuation date',
      );
    }
    if (!Number.isFinite(usdArsRate.usdArsBuy) || usdArsRate.usdArsBuy <= 0) {
      throw new InternalServerErrorException('The USD/ARS quote is invalid');
    }

    const quoteConditions = latestCurrencyQuoteDates.flatMap(
      ({ currencyId, _max }) =>
        _max.date ? [{ currencyId, date: _max.date }] : [],
    );
    const currencyQuotes =
      quoteConditions.length === 0
        ? []
        : await this.prisma.dollarCurrencyQuote.findMany({
            where: { OR: quoteConditions },
            select: { currencyId: true, date: true, usdValue: true },
          });
    const quotesByCurrency = new Map(
      currencyQuotes.map((quote) => [quote.currencyId, quote]),
    );
    const missingQuoteAccount = accounts.find(
      ({ currency }) =>
        !['ARS', 'USD'].includes(currency.code.toUpperCase()) &&
        !quotesByCurrency.has(currency.id),
    );
    if (missingQuoteAccount) {
      throw new NotFoundException(
        `No USD quote is available for currency ${missingQuoteAccount.currency.code}`,
      );
    }
    if (
      currencyQuotes.some(
        ({ usdValue }) => !Number.isFinite(usdValue) || usdValue <= 0,
      )
    ) {
      throw new InternalServerErrorException('A currency USD quote is invalid');
    }

    const balanceByAccount = new Map(
      movementTotals.map(({ financialAccountId, _sum }) => [
        financialAccountId,
        _sum.amount ?? 0,
      ]),
    );
    const accountBalances = accounts.map((account) => {
      const balance = balanceByAccount.get(account.id) ?? 0;
      const code = account.currency.code.toUpperCase();
      let balanceArs: number;
      let balanceUsd: number;

      if (code === 'ARS') {
        balanceArs = balance;
        balanceUsd = balance / usdArsRate.usdArsBuy;
      } else if (code === 'USD') {
        balanceArs = balance * usdArsRate.usdArsBuy;
        balanceUsd = balance;
      } else {
        const quote = quotesByCurrency.get(account.currency.id);
        if (!quote) {
          throw new NotFoundException(
            `No USD quote is available for currency ${account.currency.code}`,
          );
        }
        balanceUsd = balance * quote.usdValue;
        balanceArs = balanceUsd * usdArsRate.usdArsBuy;
      }

      return {
        financialAccountId: account.id,
        accountHolder: account.accountHolder,
        financialAccountType: account.financialAccountType,
        currency: account.currency,
        isActive: account.isActive,
        balance,
        balanceArs,
        balanceUsd,
      };
    });

    return {
      valuationDate,
      exchangeRates: {
        usdArsBuy: usdArsRate,
        currenciesToUsd: currencyQuotes,
      },
      accounts: accountBalances,
      totals: {
        ars: accountBalances.reduce(
          (total, account) => total + account.balanceArs,
          0,
        ),
        usd: accountBalances.reduce(
          (total, account) => total + account.balanceUsd,
          0,
        ),
      },
    };
  }

  async add(dto: CreateFinancialAccountDto) {
    const accountHolderId = this.requiredId(dto?.accountHolderId);
    const financialAccountTypeId = this.requiredId(dto?.financialAccountTypeId);
    const currencyId = this.requiredId(dto?.currencyId);

    const [accountHolder, financialAccountType, currency] = await Promise.all([
      this.prisma.accountHolder.findUnique({
        where: { id: accountHolderId },
        select: { id: true },
      }),
      this.prisma.financialAccountType.findUnique({
        where: { id: financialAccountTypeId },
        select: { id: true },
      }),
      this.prisma.currency.findUnique({
        where: { id: currencyId },
        select: { id: true },
      }),
    ]);

    if (!accountHolder) {
      throw new NotFoundException('Account holder not found');
    }
    if (!financialAccountType) {
      throw new NotFoundException('Financial account type not found');
    }
    if (!currency) {
      throw new NotFoundException('Currency not found');
    }

    return this.prisma.financialAccount.create({
      data: { accountHolderId, financialAccountTypeId, currencyId },
      include: {
        accountHolder: true,
        financialAccountType: true,
        currency: true,
      },
    });
  }

  async update(id: string, dto: UpdateFinancialAccountDto) {
    const accountHolderId = this.requiredId(dto?.accountHolderId);
    const financialAccountTypeId = this.requiredId(dto?.financialAccountTypeId);
    const currencyId = this.requiredId(dto?.currencyId);
    if (dto?.isActive !== undefined && typeof dto.isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean');
    }
    const existingAccount = await this.prisma.financialAccount.findUnique({
      where: { id },
      select: {
        id: true,
        currencyId: true,
        _count: { select: { movements: true } },
      },
    });
    if (!existingAccount) {
      throw new NotFoundException('Financial account not found');
    }
    if (
      existingAccount.currencyId !== currencyId &&
      existingAccount._count.movements > 0
    ) {
      throw new BadRequestException(
        'The currency of an account with movements cannot be changed',
      );
    }

    const [accountHolder, financialAccountType, currency] = await Promise.all([
      this.prisma.accountHolder.findUnique({
        where: { id: accountHolderId },
        select: { id: true },
      }),
      this.prisma.financialAccountType.findUnique({
        where: { id: financialAccountTypeId },
        select: { id: true },
      }),
      this.prisma.currency.findUnique({
        where: { id: currencyId },
        select: { id: true },
      }),
    ]);

    if (!accountHolder) {
      throw new NotFoundException('Account holder not found');
    }
    if (!financialAccountType) {
      throw new NotFoundException('Financial account type not found');
    }
    if (!currency) {
      throw new NotFoundException('Currency not found');
    }

    return this.prisma.financialAccount.update({
      where: { id },
      data: {
        accountHolderId,
        financialAccountTypeId,
        currencyId,
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: {
        accountHolder: true,
        financialAccountType: true,
        currency: true,
      },
    });
  }

  async delete(id: string) {
    return this.prisma.financialAccount.delete({ where: { id } });
  }

  private requiredId(value: unknown) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException('All financial account ids are required');
    }
    return value;
  }
}
