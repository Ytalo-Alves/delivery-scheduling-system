ALTER TYPE "ScheduleStatus" ADD VALUE IF NOT EXISTS 'CHECKED_IN';
ALTER TYPE "ScheduleStatus" ADD VALUE IF NOT EXISTS 'RECEIVING';

ALTER TABLE "Schedule"
  ADD COLUMN IF NOT EXISTS "dock" TEXT,
  ADD COLUMN IF NOT EXISTS "vehicle_plate" TEXT,
  ADD COLUMN IF NOT EXISTS "driver_name" TEXT,
  ADD COLUMN IF NOT EXISTS "gate_notes" TEXT,
  ADD COLUMN IF NOT EXISTS "checked_in_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "receiving_started_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "completed_at" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Schedule_dock_idx" ON "Schedule"("dock");
CREATE INDEX IF NOT EXISTS "Schedule_vehicle_plate_idx" ON "Schedule"("vehicle_plate");
