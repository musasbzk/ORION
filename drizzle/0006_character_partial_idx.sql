-- Partial unique index para garantir apenas uma referência primária por personagem
CREATE UNIQUE INDEX "character_references_primary_uq"
  ON "character_references" ("character_id")
  WHERE "is_primary" = true;