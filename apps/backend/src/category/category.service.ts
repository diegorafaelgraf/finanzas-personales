import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async add(createCategoryDto: CreateCategoryDto) {
    return this.prisma.category.create({
      data: { name: this.requiredName(createCategoryDto?.name) },
    });
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto) {
    const name = this.requiredName(updateCategoryDto?.name);
    await this.findById(id);

    return this.prisma.category.update({
      where: { id },
      data: { name },
    });
  }

  async delete(id: string) {
    return this.prisma.category.delete({
      where: { id },
    });
  }

  private requiredName(value: unknown) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException('Name must be a non-empty string');
    }

    return value.trim();
  }
}
