-- AlterTable
ALTER TABLE `TeachersSheetsSyncLog` MODIFY `message` LONGTEXT NOT NULL;

-- AlterTable
ALTER TABLE `TeachersSheetsSyncState` MODIFY `lastError` LONGTEXT NULL;

-- AlterTable
ALTER TABLE `TeachersSheetsWorkerState` MODIFY `lastError` LONGTEXT NULL;
