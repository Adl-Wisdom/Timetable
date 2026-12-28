-- Teacher working days and lesson-slot availability.
CREATE TABLE `TeacherAvailability` (
    `id` CHAR(36) NOT NULL,
    `teacherId` CHAR(36) NOT NULL,
    `weekday` ENUM('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN') NOT NULL,
    `timeSlotId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TeacherAvailability_teacherId_idx`(`teacherId`),
    INDEX `TeacherAvailability_timeSlotId_idx`(`timeSlotId`),
    UNIQUE INDEX `TeacherAvailability_teacherId_weekday_timeSlotId_key`(`teacherId`, `weekday`, `timeSlotId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `TeacherAvailability`
  ADD CONSTRAINT `TeacherAvailability_teacherId_fkey`
  FOREIGN KEY (`teacherId`) REFERENCES `Teacher`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `TeacherAvailability`
  ADD CONSTRAINT `TeacherAvailability_timeSlotId_fkey`
  FOREIGN KEY (`timeSlotId`) REFERENCES `TimeSlot`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
