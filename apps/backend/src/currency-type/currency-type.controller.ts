import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateCurrencyTypeDto } from './dto/create-currency-type.dto';
import { CurrencyTypeService } from './currency-type.service';
import { UpdateCurrencyTypeDto } from './dto/update-currency-type.dto';

@Controller('currency-type')
export class CurrencyTypeController {
  constructor(private readonly currencyTypeService: CurrencyTypeService) {}

  @Get()
  findAll() {
    return this.currencyTypeService.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.currencyTypeService.findById(id);
  }

  @Post()
  add(@Body() dto: CreateCurrencyTypeDto) {
    return this.currencyTypeService.add(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCurrencyTypeDto) {
    return this.currencyTypeService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.currencyTypeService.delete(id);
  }
}
