export class UpdateFinancialAccountDto {
  accountHolderId!: string;
  financialAccountTypeId!: string;
  currencyId!: string;
  isActive?: boolean;
}
