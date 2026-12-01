import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AccountHolderModule } from './account-holder/account-holder.module';
import { PrismaExceptionFilter } from './common/filters/prisma/exception.filter';
import { FinancialAccountTypeModule } from './financial-account-type/financial-account-type.module';
import { CategoryModule } from './category/category.module';
import { ExpenseModule } from './expense/expense.module';
import { MovementModule } from './movement/movement.module';
import { CurrencyTypeModule } from './currency-type/currency-type.module';
import { CurrencyModule } from './currency/currency.module';
import { FinancialAccountModule } from './financial-account/financial-account.module';
import { BlueDollarRateModule } from './blue-dollar-rate/blue-dollar-rate.module';
import { DollarCurrencyQuoteModule } from './dollar-currency-quote/dollar-currency-quote.module';
import { MovementTypeModule } from './movement-type/movement-type.module';

@Module({
  imports: [
    PrismaModule,
    AccountHolderModule,
    FinancialAccountTypeModule,
    CategoryModule,
    ExpenseModule,
    MovementModule,
    CurrencyTypeModule,
    CurrencyModule,
    FinancialAccountModule,
    BlueDollarRateModule,
    DollarCurrencyQuoteModule,
    MovementTypeModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: PrismaExceptionFilter,
    },
  ],
})
export class AppModule {}
