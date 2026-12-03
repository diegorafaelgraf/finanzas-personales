export class CreateSaleDto {
  sourceFinancialAccountId!: string;
  destinationFinancialAccountId!: string;
  sourceAmount!: number;
  destinationAmount!: number;
  date!: string;
}
