import type { Prisma } from "@prisma/client";

export async function setStudentActiveGroup(
  tx: Prisma.TransactionClient,
  studentId: string,
  groupId: string | null,
) {
  const now = new Date();

  if (!groupId) {
    await tx.studentGroup.updateMany({
      where: { studentId, leftAt: null },
      data: { leftAt: now },
    });
    return;
  }

  await tx.studentGroup.updateMany({
    where: {
      studentId,
      leftAt: null,
      NOT: { groupId },
    },
    data: { leftAt: now },
  });

  const existing = await tx.studentGroup.findUnique({
    where: {
      studentId_groupId: { studentId, groupId },
    },
  });

  if (!existing) {
    await tx.studentGroup.create({
      data: {
        studentId,
        groupId,
        joinedAt: now,
        leftAt: null,
      },
    });
    return;
  }

  if (existing.leftAt) {
    await tx.studentGroup.update({
      where: { id: existing.id },
      data: {
        leftAt: null,
        joinedAt: now,
      },
    });
  }
}
