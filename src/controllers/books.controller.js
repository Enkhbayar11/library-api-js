import { prisma } from "../db.js";

// "abc" → 400 (NaN-ээр Prisma руу явуулахгүй)
function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ message: "id must be a positive integer" });
    return null;
  }
  return id;
}

// Seminar 9: query-ийн тоог шалгана. "abc" бол Prisma руу NaN явуулахгүй, 400 шиднэ.
function toNumber(value, name) {
  const n = Number(value);
  if (Number.isNaN(n)) {
    throw { status: 400, message: `${name} тоо байх ёстой` };
  }
  return n;
}

// Seminar 9: ?authorId, ?available, ?q, ?author, ?minPrice, ?maxPrice, ?ids
function buildWhere(query) {
  const where = {};

  if (query.authorId) {
    where.authorId = toNumber(query.authorId, "authorId");
  }
  if (query.available) {
    where.isAvailable = query.available === "true";
  }

  // Хайлт: гарчиг болон зохиолчийн нэрээр, том жижиг үсэг хамаагүй
  if (query.q) {
    where.title = { contains: query.q, mode: "insensitive" };
  }
  if (query.author) {
    where.author = {
      name: { contains: query.author, mode: "insensitive" },
    };
  }

  // Үнийн хүрээ: gte = их буюу тэнцүү, lte = бага буюу тэнцүү
  const price = {};
  if (query.minPrice) price.gte = toNumber(query.minPrice, "minPrice");
  if (query.maxPrice) price.lte = toNumber(query.maxPrice, "maxPrice");
  if (Object.keys(price).length > 0) {
    where.price = price;
  }

  // Бие даалт 1: ?ids=1,3,5 → { id: { in: [1, 3, 5] } }
  if (query.ids) {
    where.id = { in: query.ids.split(",").map((s) => toNumber(s, "ids")) };
  }

  return where;
}

// Seminar 9: ?sort=price&order=asc
// Бие даалт 2: ?sort=-price → desc, ?sort=price → asc
function buildOrderBy(query) {
  const allowed = ["title", "price", "createdAt"]; // allowlist: ?sort=password алдаа өгөхгүй
  let sort = String(query.sort ?? "");
  let order = query.order === "asc" ? "asc" : "desc";

  if (sort.startsWith("-")) {
    sort = sort.slice(1);
    order = "desc";
  } else if (sort && !query.order) {
    order = "asc";
  }

  if (!allowed.includes(sort)) {
    sort = "createdAt";
  }
  return { [sort]: order };
}

// GET /books — шүүх, хайх, эрэмбэлэх
export async function list(req, res) {
  const books = await prisma.book.findMany({
    where: buildWhere(req.query),
    orderBy: buildOrderBy(req.query),
    include: { author: true },
  });
  res.json(books);
}

// GET /books/search?q=node
export async function search(req, res) {
  const q = String(req.query.q ?? "");
  const books = await prisma.book.findMany({
    where: { title: { contains: q, mode: "insensitive" } },
    include: { author: true },
    orderBy: { id: "asc" },
  });
  res.json(books);
}

// GET /books/:id
export async function getOne(req, res) {
  const id = parseId(req, res);
  if (id === null) return;

  const book = await prisma.book.findUnique({
    where: { id },
    include: { author: true },
  });
  if (!book) {
    return res.status(404).json({ message: "Book not found" });
  }
  res.json(book);
}

// POST /books { title, price, authorId }
export async function create(req, res) {
  const { title, price, authorId } = req.body ?? {};

  // return-гүй бол "Cannot set headers after they are sent" гарна (Seminar 4)
  if (!title || typeof title !== "string") {
    return res.status(400).json({ message: "title is required" });
  }
  if (typeof price !== "number" || price < 0) {
    return res.status(400).json({ message: "price must be a non-negative number" });
  }
  if (!Number.isInteger(authorId)) {
    return res.status(400).json({ message: "authorId is required" });
  }

  try {
    const book = await prisma.book.create({
      data: { title, price, authorId },
    });
    res.status(201).json(book);
  } catch (err) {
    if (err.code === "P2003") {
      // Foreign key constraint failed — ийм author байхгүй
      return res.status(400).json({ message: "Author not found" });
    }
    throw err;
  }
}

// PATCH /books/:id { price: 50000 }
export async function update(req, res) {
  const id = parseId(req, res);
  if (id === null) return;

  // Зөвхөн зөвшөөрөгдсөн талбаруудыг авна
  const { title, price, isAvailable, authorId } = req.body ?? {};
  const data = {};
  if (title !== undefined) data.title = title;
  if (price !== undefined) data.price = price;
  if (isAvailable !== undefined) data.isAvailable = isAvailable;
  if (authorId !== undefined) data.authorId = authorId;

  try {
    const book = await prisma.book.update({ where: { id }, data });
    res.json(book);
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "Book not found" });
    }
    if (err.code === "P2003") {
      return res.status(400).json({ message: "Author not found" });
    }
    if (err.name === "PrismaClientValidationError") {
      return res.status(400).json({ message: "Invalid field value" });
    }
    throw err;
  }
}

// DELETE /books/:id
export async function remove(req, res) {
  const id = parseId(req, res);
  if (id === null) return;

  try {
    await prisma.book.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "Book not found" });
    }
    throw err;
  }
}
