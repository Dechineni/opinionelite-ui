-- New project statuses
ALTER TYPE "ProjectStatus" ADD VALUE IF NOT EXISTS 'BOOKED';
ALTER TYPE "ProjectStatus" ADD VALUE IF NOT EXISTS 'PAUSED';
