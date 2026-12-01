import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AddFinancialAccountTypeDto } from './dto/add-financial-account-type.dto';
import { FinancialAccountTypeService } from './financial-account-type.service';
import { UpdateFinancialAccountTypeDto } from './dto/update-financial-account-type.dto';

@Controller('financial-account-type')
export class FinancialAccountTypeController {
  constructor(
    private readonly financialAccountTypeService: FinancialAccountTypeService,
  ) {}

  @Get()
  findAll() {
    return this.financialAccountTypeService.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.financialAccountTypeService.findById(id);
  }

  @Post()
  add(@Body() addFinancialAccountTypeDto: AddFinancialAccountTypeDto) {
    return this.financialAccountTypeService.add(addFinancialAccountTypeDto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateFinancialAccountTypeDto: UpdateFinancialAccountTypeDto,
  ) {
    return this.financialAccountTypeService.update(
      id,
      updateFinancialAccountTypeDto,
    );
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.financialAccountTypeService.delete(id);
  }
}
