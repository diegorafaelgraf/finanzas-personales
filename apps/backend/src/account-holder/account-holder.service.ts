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
    return this.prisma.accountHolder.findMany();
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
