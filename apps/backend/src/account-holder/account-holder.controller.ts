import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AccountHolderService } from './account-holder.service';
import { CreateAccountHolderDto } from './dto/create-account-holder.dto';
import { UpdateAccountHolderDto } from './dto/update-account-holder.dto';

@Controller('account-holder')
export class AccountHolderController {
  constructor(private readonly accountHolderService: AccountHolderService) {}

  @Get()
  findAll() {
    return this.accountHolderService.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.accountHolderService.findById(id);
  }

  @Post()
  create(@Body() createAccountHolderDto: CreateAccountHolderDto) {
    return this.accountHolderService.create(createAccountHolderDto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateAccountHolderDto: UpdateAccountHolderDto,
  ) {
    return this.accountHolderService.update(id, updateAccountHolderDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.accountHolderService.remove(id);
  }
}
