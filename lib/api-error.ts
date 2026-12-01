import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

const databaseUnavailableCodes = new Set(["P1001", "P1002", "P2024"]);
const schemaMismatchCodes = new Set(["P2021", "P2022"]);

function isDatabaseUnavailable(error: unknown) {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return error.errorCode === undefined || databaseUnavailableCodes.has(error.errorCode);
  }

  return error instanceof Prisma.PrismaClientKnownRequestError
    && databaseUnavailableCodes.has(error.code);
}

export function apiErrorResponse(error: unknown, context: string) {
  console.error(`${context}:`, error);

  const unavailable = isDatabaseUnavailable(error);
  const schemaMismatch = error instanceof Prisma.PrismaClientKnownRequestError
    && schemaMismatchCodes.has(error.code);
  return NextResponse.json(
    {
      error: unavailable
        ? "Hifadhidata haipatikani kwa sasa. Hakikisha PostgreSQL inaendelea na DATABASE_URL inaelekeza kwenye seva sahihi."
        : schemaMismatch
          ? "Schema ya hifadhidata haitoshei na programu. Endesha npm run db:deploy kisha npm run db:generate."
          : "Imeshindikana kukamilisha ombi. Angalia logi za seva kwa maelezo.",
    },
    { status: unavailable || schemaMismatch ? 503 : 500 },
  );
}
