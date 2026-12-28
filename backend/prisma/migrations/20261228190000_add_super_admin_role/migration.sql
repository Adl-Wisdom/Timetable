-- AlterTable: add SUPER_ADMIN to Role enum across User, AiUsageLog, and RolePermission
ALTER TABLE `User` MODIFY `role` ENUM('STUDENT', 'TEACHER', 'STAFF', 'MANAGER', 'ADMIN', 'SUPER_ADMIN') NOT NULL;

-- AlterTable
ALTER TABLE `AiUsageLog` MODIFY `role` ENUM('STUDENT', 'TEACHER', 'STAFF', 'MANAGER', 'ADMIN', 'SUPER_ADMIN') NULL;

-- AlterTable
ALTER TABLE `RolePermission` MODIFY `role` ENUM('STUDENT', 'TEACHER', 'STAFF', 'MANAGER', 'ADMIN', 'SUPER_ADMIN') NOT NULL;
