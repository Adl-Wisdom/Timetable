-- AlterTable: track whether a user must change their temporary password on first login
ALTER TABLE `User` ADD COLUMN `mustChangePassword` BOOLEAN NOT NULL DEFAULT false;
