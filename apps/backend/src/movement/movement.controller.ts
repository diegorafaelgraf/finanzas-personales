import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CreateAdjustmentDto } from './dto/create-adjustment.dto';
import { CreateIncomeDto } from './dto/create-income.dto';
import { CreateSaleDto } from './dto/create-sale.dto';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { MovementService } from './movement.service';

@Controller('movement')
export class MovementController {
  constructor(private readonly movementService: MovementService) {}

  @Get('financial-account/:financialAccountId')
  findByFinancialAccountId(
    @Param('financialAccountId') financialAccountId: string,
  ) {
    return this.movementService.findByFinancialAccountId(financialAccountId);
  }

  @Get('income/suggestions')
  findIncomeSuggestions(@Query('q') query = '') {
    return this.movementService.findIncomeSuggestions(query);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.movementService.delete(id);
  }

  @Post('adjustment')
  createAdjustment(@Body() dto: CreateAdjustmentDto) {
    return this.movementService.createAdjustment(dto);
  }

  @Post('income')
  createIncome(@Body() dto: CreateIncomeDto) {
    return this.movementService.createIncome(dto);
  }

  @Post('transfer')
  createTransfer(@Body() dto: CreateTransferDto) {
    return this.movementService.createTransfer(dto);
  }

  @Post('sale')
  createSale(@Body() dto: CreateSaleDto) {
    return this.movementService.createSale(dto);
  }
}
