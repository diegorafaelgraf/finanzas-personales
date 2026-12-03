import { BadRequestException } from '@nestjs/common';

export async function assertSufficientBalance(
  balanceQuery: Promise<{ _sum: { amount: number | null } }>,
  debitAmount: number,
) {
  const balance = (await balanceQuery)._sum.amount ?? 0;

  if (balance < debitAmount) {
    throw new BadRequestException(
      'Saldo insuficiente para completar este movimiento',
    );
  }
}
