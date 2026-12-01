UPDATE "currency"
SET "symbol" = 'AR$'
WHERE "code" = 'ARSs'
  AND "name" = 'Pesos argentino'
  AND "symbol" = '$';

DROP INDEX "currency_currencyTypeId_code_key";

CREATE UNIQUE INDEX "currency_code_key" ON "currency"("code");
CREATE UNIQUE INDEX "currency_name_key" ON "currency"("name");
CREATE UNIQUE INDEX "currency_symbol_key" ON "currency"("symbol");
