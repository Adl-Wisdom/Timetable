const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const outDir = path.join(__dirname, "..", "backups");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = path.join(outDir, `pre-excel-import-${stamp}.json`);

  const data = {
    departments: await prisma.department.findMany(),
    rooms: await prisma.room.findMany(),
    timeSlots: await prisma.timeSlot.findMany(),
    holidays: await prisma.holiday.findMany(),
    cohorts: await prisma.cohort.findMany(),
    parentGroups: await prisma.parentGroup.findMany(),
    groups: await prisma.group.findMany(),
    students: await prisma.student.findMany(),
    studentGroups: await prisma.studentGroup.findMany(),
    teachers: await prisma.teacher.findMany(),
    teacherDepartments: await prisma.teacherDepartment.findMany(),
    subjects: await prisma.subject.findMany({ include: { teachers: { select: { id: true } } } }),
    calendarDays: await prisma.calendarDay.findMany(),
    schedules: await prisma.schedule.findMany(),
    scheduleEntries: await prisma.scheduleEntry.findMany(),
    lessons: await prisma.lesson.findMany(),
    attendance: await prisma.attendance.findMany(),
    gradeBooks: await prisma.gradeBook.findMany(),
    gradeRecords: await prisma.gradeRecord.findMany(),
  };

  fs.writeFileSync(outFile, JSON.stringify(data));
  console.log(JSON.stringify({ backup: outFile, schedules: data.schedules.length, students: data.students.length }));
}

main()
  .catch((err) => {
    console.error(err && err.message ? err.message : "backup failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
