-- Allow a teacher to belong to one or more departments.
CREATE TABLE `TeacherDepartment` (
    `teacherId` CHAR(36) NOT NULL,
    `departmentId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TeacherDepartment_departmentId_idx`(`departmentId`),
    PRIMARY KEY (`teacherId`, `departmentId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `TeacherDepartment`
  ADD CONSTRAINT `TeacherDepartment_teacherId_fkey`
  FOREIGN KEY (`teacherId`) REFERENCES `Teacher`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `TeacherDepartment`
  ADD CONSTRAINT `TeacherDepartment_departmentId_fkey`
  FOREIGN KEY (`departmentId`) REFERENCES `Department`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO `TeacherDepartment` (`teacherId`, `departmentId`, `createdAt`)
SELECT `id`, `departmentId`, NOW(3)
FROM `Teacher`
WHERE `departmentId` IS NOT NULL;
