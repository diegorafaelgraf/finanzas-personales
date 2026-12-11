import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ExpenseService } from './expense.service';

@Controller('expense')
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  @Get('suggestions')
  findSuggestions(@Query('q') query = '') {
    return this.expenseService.findSuggestions(query);
  }

  @Get()
  findAll() {
    return this.expenseService.findAll();
  }

  @Post()
  add(@Body() createExpenseDto: CreateExpenseDto) {
    return this.expenseService.add(createExpenseDto);
  }
}
