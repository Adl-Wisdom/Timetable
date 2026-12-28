const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const march = await prisma.schedule.findMany({
    where: {
      calendarDay: { date: new Date("2027-03-01T00:00:00.000Z") },
      timeSlot: { slotNumber: 1 },
      group: {
        name: {
          in: ["IT 23A", "Japanese 26A", "Employability 23 / Co-work 23"],
        },
      },
    },
    select: {
      group: { select: { name: true } },
      subject: { select: { name: true } },
    },
  });
  console.log("march", march);

  await prisma.schedule.update({
    where: { id: "c2cbcbf9-acb0-4eae-bc6f-b07fa860e34e" },
    data: { groupId: "f84ee88b-5977-4b2b-94b9-1310aa869b5e" },
  });
  const restored = await prisma.schedule.findUnique({
    where: { id: "c2cbcbf9-acb0-4eae-bc6f-b07fa860e34e" },
    select: { group: { select: { name: true } }, subject: { select: { name: true } } },
  });
  console.log("dec restored", restored);
}

main()
  .catch((e) => {
    console.error(e?.message || String(e));
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
