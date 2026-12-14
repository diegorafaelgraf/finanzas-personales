import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateFinancialAccountDto } from './dto/create-financial-account.dto';
import { UpdateFinancialAccountDto } from './dto/update-financial-account.dto';
import { FinancialAccountService } from './financial-account.service';

@Controller('financial-account')
export class FinancialAccountController {
  constructor(
    private readonly financialAccountService: FinancialAccountService,
  ) {}

  @Get()
  findAll() {
    return this.financialAccountService.findAll();
  }

  @Get('balances')
  getAllBalances() {
    return this.financialAccountService.getAllBalances();
  }

  @Get('reports/monthly-balances')
  getMonthlyBalances() {
    return this.financialAccountService.getMonthlyBalances();
  }

  @Get(':id/balance')
  getBalance(@Param('id') id: string) {
    return this.financialAccountService.getBalance(id);
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.financialAccountService.findById(id);
  }

  @Post()
  add(@Body() dto: CreateFinancialAccountDto) {
    return this.financialAccountService.add(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateFinancialAccountDto) {
    return this.financialAccountService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.financialAccountService.delete(id);
  }
}
