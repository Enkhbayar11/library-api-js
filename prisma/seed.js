// node prisma/seed.js
import { prisma } from "../src/db.js";

// Дахин ажиллуулахад "Unique constraint failed: email" гарахгүйн тулд эхлээд цэвэрлэнэ
await prisma.book.deleteMany();
await prisma.author.deleteMany();

const bat = await prisma.author.create({
  data: { name: "Бат", email: "bat@mail.mn" },
});
const saraa = await prisma.author.create({
  data: { name: "Сараа", email: "saraa@mail.mn" },
});
// Seminar 9: гурав дахь зохиолч
const bold = await prisma.author.create({
  data: { name: "Болд", email: "bold@mail.mn" },
});

await prisma.book.createMany({
  data: [
    { title: "Node.js Basics", price: 45000, authorId: bat.id },
    { title: "Express in Action", price: 52000, authorId: bat.id },
    { title: "SQL for Kids", price: 30000, authorId: saraa.id },
    // Seminar 9: шүүлтүүр турших 6 ном (нийт 9)
    { title: "Node.js Testing", price: 58000, authorId: bat.id },
    { title: "REST API Design", price: 39000, authorId: saraa.id, isAvailable: false },
    { title: "SQL Joins", price: 27000, authorId: saraa.id },
    { title: "Express Security", price: 66000, authorId: bold.id },
    { title: "Prisma Relations", price: 48000, authorId: bold.id },
    { title: "Node Streams", price: 72000, authorId: bold.id, isAvailable: false },
  ],
});

console.log("Seed OK:", { bat: bat.id, saraa: saraa.id, bold: bold.id });
await prisma.$disconnect();
