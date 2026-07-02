CREATE TABLE IF NOT EXISTS "Driver" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "document" TEXT NOT NULL,
  "phone" TEXT,
  "photo_url" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Driver_document_key" ON "Driver"("document");
CREATE INDEX IF NOT EXISTS "Driver_name_idx" ON "Driver"("name");
CREATE INDEX IF NOT EXISTS "Driver_document_idx" ON "Driver"("document");

ALTER TABLE "Schedule" ADD COLUMN IF NOT EXISTS "driver_id" TEXT;
CREATE INDEX IF NOT EXISTS "Schedule_driver_id_idx" ON "Schedule"("driver_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'Schedule_driver_id_fkey'
  ) THEN
    ALTER TABLE "Schedule"
      ADD CONSTRAINT "Schedule_driver_id_fkey"
      FOREIGN KEY ("driver_id") REFERENCES "Driver"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
