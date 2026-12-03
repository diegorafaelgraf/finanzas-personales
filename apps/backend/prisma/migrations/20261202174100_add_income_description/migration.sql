-- Add an optional detail to movements; income creation requires it at the service layer.
ALTER TABLE "movement" ADD COLUMN "description" TEXT;
