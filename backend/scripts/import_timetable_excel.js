const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const payloadPath = path.join(__dirname, "timetable_excel_payload.json");

function weekdayFromISO(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][dt.getUTCDay()];
}

function timeValue(hhmm) {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

async function wipeAcademicData() {
  await prisma.gradeRecord.deleteMany();
  await prisma.gradeBook.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.scheduleEntry.deleteMany();
  await prisma.calendarDay.deleteMany();
  await prisma.studentGroup.deleteMany();
  await prisma.studentsSheetsRowState.deleteMany();
  await prisma.studentsSheetsConflict.deleteMany();
  await prisma.studentsSheetsOutboxEvent.deleteMany();

  await prisma.user.updateMany({
    where: { OR: [{ studentId: { not: null } }, { teacherId: { not: null } }] },
    data: { studentId: null, teacherId: null },
  });
  await prisma.user.deleteMany({
    where: { role: { in: ["STUDENT", "TEACHER"] } },
  });

  await prisma.teacherDepartment.deleteMany();
  await prisma.$executeRawUnsafe("DELETE FROM `_SubjectToTeacher`");
  await prisma.subject.deleteMany();
  await prisma.group.deleteMany();
  await prisma.student.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.parentGroup.deleteMany();
  await prisma.cohort.deleteMany();
  await prisma.department.deleteMany();
  await prisma.room.deleteMany();
}

async function main() {
  const payload = JSON.parse(fs.readFileSync(payloadPath, "utf8"));
  await wipeAcademicData();

  const departmentIds = {};
  for (const name of payload.departments) {
    const row = await prisma.department.create({ data: { name } });
    departmentIds[name] = row.id;
  }

  const parentGroupIds = {};
  for (const name of payload.parentGroups) {
    const row = await prisma.parentGroup.create({ data: { name } });
    parentGroupIds[name] = row.id;
  }

  const cohortIds = {};
  for (const [i, cohort] of payload.cohorts.entries()) {
    const row = await prisma.cohort.create({
      data: { code: cohort.code, year: cohort.year, sortOrder: i },
    });
    cohortIds[cohort.code] = row.id;
  }

  const roomIds = {};
  for (const room of payload.rooms) {
    const row = await prisma.room.create({
      data: { name: room.name, capacity: room.capacity ?? null },
    });
    roomIds[room.name] = row.id;
  }

  for (const slot of payload.timeSlots) {
    await prisma.timeSlot.update({
      where: { slotNumber: slot.slotNumber },
      data: {
        startTime: timeValue(slot.start),
        endTime: timeValue(slot.end),
        isBreak: false,
      },
    });
  }
  const slots = await prisma.timeSlot.findMany();
  const slotIds = Object.fromEntries(slots.map((s) => [s.slotNumber, s.id]));

  const groupIds = {};
  for (const group of payload.groups) {
    const row = await prisma.group.create({
      data: {
        name: group.name,
        parentGroupId: parentGroupIds[group.parentGroup] ?? null,
        cohortId: group.cohort ? cohortIds[group.cohort] ?? null : null,
      },
    });
    groupIds[group.name] = row.id;
  }

  const studentIds = {};
  for (const student of payload.students) {
    const row = await prisma.student.create({
      data: {
        fullName: student.fullName,
        studentNumber: student.studentNumber,
        status: "ACTIVE",
      },
    });
    studentIds[student.studentNumber] = row.id;
  }

  const memberships = [];
  for (const student of payload.students) {
    for (const groupName of student.groups) {
      if (!groupIds[groupName]) continue;
      memberships.push({
        studentId: studentIds[student.studentNumber],
        groupId: groupIds[groupName],
      });
    }
  }
  if (memberships.length) {
    await prisma.studentGroup.createMany({ data: memberships });
  }

  const subjectIds = {};
  for (const subject of payload.subjects) {
    const row = await prisma.subject.create({
      data: {
        name: subject.name,
        weeklyLessons: subject.weeklyLessons || 1,
        totalLessons: subject.totalLessons || 0,
        parentGroupId: parentGroupIds[subject.parentGroup] ?? null,
      },
    });
    subjectIds[subject.name] = row.id;
  }

  const teacherIds = {};
  for (const teacher of payload.teachers) {
    const firstDept = teacher.departments[0];
    const row = await prisma.teacher.create({
      data: {
        fullName: teacher.fullName,
        departmentId: firstDept ? departmentIds[firstDept] ?? null : null,
      },
    });
    teacherIds[teacher.fullName] = row.id;
    for (const dept of teacher.departments) {
      if (!departmentIds[dept]) continue;
      await prisma.teacherDepartment.create({
        data: { teacherId: row.id, departmentId: departmentIds[dept] },
      });
    }
    if (teacher.subjects.length) {
      await prisma.teacher.update({
        where: { id: row.id },
        data: {
          subjects: {
            connect: teacher.subjects
              .filter((name) => subjectIds[name])
              .map((name) => ({ id: subjectIds[name] })),
          },
        },
      });
    }
  }

  const dates = [...new Set(payload.lessons.map((l) => l.date))].sort();
  const calendarDayIds = {};
  for (const date of dates) {
    const [y, m, d] = date.split("-").map(Number);
    const row = await prisma.calendarDay.create({
      data: {
        date: new Date(Date.UTC(y, m - 1, d)),
        weekday: weekdayFromISO(date),
        month: m,
        year: y,
      },
    });
    calendarDayIds[date] = row.id;
  }

  const seenGroup = new Set();
  const seenTeacher = new Set();
  const seenRoom = new Set();
  const rows = [];
  let skipped = 0;

  for (const lesson of payload.lessons) {
    const groupId = groupIds[lesson.group];
    const subjectId = subjectIds[lesson.subject];
    const calendarDayId = calendarDayIds[lesson.date];
    const timeSlotId = slotIds[lesson.slotNumber];
    const teacherName = (lesson.teachers && lesson.teachers[0]) || "Belgilanmagan";
    const teacherId = teacherIds[teacherName];
    if (!groupId || !subjectId || !calendarDayId || !timeSlotId || !teacherId) {
      skipped += 1;
      continue;
    }
    const gKey = `${calendarDayId}|${timeSlotId}|${groupId}`;
    const tKey = `${calendarDayId}|${timeSlotId}|${teacherId}`;
    if (seenGroup.has(gKey) || seenTeacher.has(tKey)) {
      skipped += 1;
      continue;
    }
    let roomId = lesson.room ? roomIds[lesson.room] ?? null : null;
    if (roomId) {
      const rKey = `${calendarDayId}|${timeSlotId}|${roomId}`;
      if (seenRoom.has(rKey)) roomId = null;
      else seenRoom.add(rKey);
    }
    seenGroup.add(gKey);
    seenTeacher.add(tKey);
    const extraTeachers = (lesson.teachers || []).slice(1);
    rows.push({
      calendarDayId,
      timeSlotId,
      groupId,
      teacherId,
      subjectId,
      roomId,
      note: extraTeachers.length ? `Qo'shimcha o'qituvchi: ${extraTeachers.join(", ")}` : lesson.raw,
    });
  }

  const chunk = 500;
  for (let i = 0; i < rows.length; i += chunk) {
    await prisma.schedule.createMany({ data: rows.slice(i, i + chunk) });
  }

  const counts = {
    students: await prisma.student.count(),
    teachers: await prisma.teacher.count(),
    groups: await prisma.group.count(),
    subjects: await prisma.subject.count(),
    rooms: await prisma.room.count(),
    schedules: await prisma.schedule.count(),
    memberships: await prisma.studentGroup.count(),
    skippedLessons: skipped,
    importedLessons: rows.length,
  };
  console.log(JSON.stringify(counts));
}

main()
  .catch((err) => {
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
