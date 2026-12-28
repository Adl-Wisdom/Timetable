import { readFileSync } from "fs";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-static";

export function GET() {
  const filePath = path.join(process.cwd(), "public", "presentation.html");
  const html = readFileSync(filePath, "utf8");

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
