import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateBlueDollarRateDto } from './dto/create-blue-dollar-rate.dto';
import { UpdateBlueDollarRateDto } from './dto/update-blue-dollar-rate.dto';
import { BlueDollarRateService } from './blue-dollar-rate.service';

@Controller('blue-dollar-rate')
export class BlueDollarRateController {
  constructor(private readonly blueDollarRateService: BlueDollarRateService) {}

  @Get()
  findAll() {
    return this.blueDollarRateService.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.blueDollarRateService.findById(id);
  }

  @Post()
  add(@Body() dto: CreateBlueDollarRateDto) {
    return this.blueDollarRateService.add(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBlueDollarRateDto) {
    return this.blueDollarRateService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.blueDollarRateService.delete(id);
  }
}
