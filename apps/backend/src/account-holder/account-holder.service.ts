import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAccountHolderDto } from './dto/create-account-holder.dto';
import { UpdateAccountHolderDto } from './dto/update-account-holder.dto';

@Injectable()
export class AccountHolderService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const [accountHolders, financialAccounts] = await Promise.all([
      this.prisma.accountHolder.findMany(),
      this.prisma.financialAccount.findMany({
        select: {
          accountHolderId: true,
          _count: { select: { movements: true } },
        },
      }),
    ]);

    const movementCounts = new Map<string, number>();
    for (const account of financialAccounts) {
      movementCounts.set(
        account.accountHolderId,
        (movementCounts.get(account.accountHolderId) ?? 0) +
          account._count.movements,
      );
    }

    return accountHolders.map((accountHolder) => ({
      ...accountHolder,
      movementCount: movementCounts.get(accountHolder.id) ?? 0,
    }));
  }

  async findById(id: string) {
    const accountHolder = await this.prisma.accountHolder.findUnique({
      where: { id },
    });

    if (!accountHolder) {
      throw new NotFoundException('Account holder not found');
    }

    return accountHolder;
  }

  async create(createAccountHolderDto: CreateAccountHolderDto) {
    const name = this.validateName(createAccountHolderDto?.name);
    return this.prisma.accountHolder.create({
      data: { name },
    });
  }

  async update(id: string, updateAccountHolderDto: UpdateAccountHolderDto) {
    const name = this.validateName(updateAccountHolderDto?.name);
    await this.findById(id);

    return this.prisma.accountHolder.update({
      where: { id },
      data: { name },
    });
  }

  async remove(id: string) {
    return this.prisma.accountHolder.delete({
      where: { id },
    });
  }

  private validateName(name: unknown) {
    if (typeof name !== 'string' || name.trim().length === 0) {
      throw new BadRequestException('Name must be a non-empty string');
    }

    return name.trim();
  }
}
