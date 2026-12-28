-- AlterTable
ALTER TABLE `AiUsageLog` MODIFY `userMessage` LONGTEXT NOT NULL,
    MODIFY `assistantMessage` LONGTEXT NULL,
    MODIFY `error` LONGTEXT NULL;
