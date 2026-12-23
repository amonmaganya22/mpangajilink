import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { UserRole } from "@prisma/client";
import { getAuthenticatedUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

type ReceiptLanguage = "sw" | "en";

function safeText(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, " ").replace(/\s+/g, " ").trim();
}

function dateLabel(value: Date, language: ReceiptLanguage) {
  return new Intl.DateTimeFormat(language === "en" ? "en-TZ" : "sw-TZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

function wrapText(line: string, font: Awaited<ReturnType<PDFDocument["embedFont"]>>, size: number, maxWidth: number) {
  if (!line) return [""];
  const result: string[] = [];
  let current = "";
  for (const word of line.split(" ")) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) result.push(current);
      current = word;
    }
  }
  if (current) result.push(current);
  return result;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const language: ReceiptLanguage = new URL(request.url).searchParams.get("locale") === "en" ? "en" : "sw";
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: language === "en" ? "Sign in to download this receipt." : "Ingia ili kupakua stakabadhi hii." }, { status: 401 });
  }

  const { id } = await params;
  try {
    const [receipt, legacyPayment] = await Promise.all([
      prisma.paymentReceipt.findUnique({
        where: { id },
        include: {
          allocations: { select: { period: true } },
          lease: {
            include: {
              tenant: { select: { id: true, userId: true, name: true, phone: true, email: true, ownerId: true, owner: { select: { name: true, email: true } } } },
              room: { include: { building: { select: { name: true, location: true } } } },
            },
          },
        },
      }),
      prisma.payment.findUnique({
        where: { id },
        include: {
          lease: {
            include: {
              tenant: { select: { id: true, userId: true, name: true, phone: true, email: true, ownerId: true, owner: { select: { name: true, email: true } } } },
              room: { include: { building: { select: { name: true, location: true } } } },
            },
          },
        },
      }),
    ]);

    const record = receipt
      ? {
        id: receipt.id,
        amount: receipt.amount,
        method: receipt.method,
        reference: receipt.reference,
        paidAt: receipt.paidAt,
        lease: receipt.lease,
        periods: receipt.allocations.map((allocation) => allocation.period),
      }
      : legacyPayment
        ? {
          id: legacyPayment.id,
          amount: legacyPayment.amount,
          method: legacyPayment.method,
          reference: legacyPayment.reference,
          paidAt: legacyPayment.paidAt,
          lease: legacyPayment.lease,
          periods: [legacyPayment.period],
        }
        : null;

    if (!record) {
      return NextResponse.json({ error: language === "en" ? "Receipt not found." : "Stakabadhi haijapatikana." }, { status: 404 });
    }

    const isAllowed = user.role === UserRole.ADMIN
      || (user.role === UserRole.LANDLORD && record.lease.tenant.ownerId === user.id)
      || (user.role === UserRole.TENANT && record.lease.tenant.userId === user.id);
    if (!isAllowed) {
      return NextResponse.json({ error: language === "en" ? "You are not authorized to download this receipt." : "Huna ruhusa ya kupakua stakabadhi hii." }, { status: 403 });
    }

    const receiptNumber = `MLR-${record.id.toUpperCase()}`;
    const rentPeriods = [...new Set(record.periods.map((period) => dateLabel(period, language)))];
    const methodLabels: Record<string, { sw: string; en: string }> = {
      MPESA: { sw: "M-Pesa", en: "M-Pesa" },
      MIXX_BY_YAS: { sw: "Mixx by Yas", en: "Mixx by Yas" },
      AIRTEL_MONEY: { sw: "Airtel Money", en: "Airtel Money" },
      BANK: { sw: "Benki", en: "Bank" },
      CASH: { sw: "Taslimu", en: "Cash" },
    };
    const details = language === "en"
      ? [
        "PAYMENT RECEIPT",
        `Receipt number: ${receiptNumber}`,
        `Issued: ${dateLabel(record.paidAt, language)}`,
        "",
        `Tenant: ${safeText(record.lease.tenant.name)}`,
        `Tenant phone: ${safeText(record.lease.tenant.phone)}`,
        `Landlord: ${safeText(record.lease.tenant.owner.name)}`,
        "",
        `Property: ${safeText(record.lease.room.building.name)}, ${safeText(record.lease.room.building.location)}`,
        `Room: ${safeText(record.lease.room.number)}`,
        `Rent period${rentPeriods.length === 1 ? "" : "s"} covered: ${rentPeriods.join(", ")}`,
        "",
        `Amount recorded: TZS ${new Intl.NumberFormat("en-TZ").format(record.amount)}`,
        `Payment method: ${methodLabels[record.method]?.en ?? "Other"}`,
        `Transaction reference: ${record.reference ? safeText(record.reference) : "Not provided"}`,
        `Payment date: ${dateLabel(record.paidAt, language)}`,
        "",
        `Recorded by: ${safeText(record.lease.tenant.owner.name)}`,
        "Landlord signature: ______________________________",
      ]
      : [
        "STAKABADHI YA MALIPO YA KODI",
        `Namba ya stakabadhi: ${receiptNumber}`,
        `Imetolewa: ${dateLabel(record.paidAt, language)}`,
        "",
        `Mpangaji: ${safeText(record.lease.tenant.name)}`,
        `Simu ya mpangaji: ${safeText(record.lease.tenant.phone)}`,
        `Mwenye nyumba: ${safeText(record.lease.tenant.owner.name)}`,
        "",
        `Jengo na eneo: ${safeText(record.lease.room.building.name)}, ${safeText(record.lease.room.building.location)}`,
        `Chumba: ${safeText(record.lease.room.number)}`,
        `Kipindi kilicholipiwa: ${rentPeriods.join(", ")}`,
        "",
        `Kiasi kilichorekodiwa: TZS ${new Intl.NumberFormat("sw-TZ").format(record.amount)}`,
        `Njia ya malipo: ${methodLabels[record.method]?.sw ?? "Nyingine"}`,
        `Namba ya muamala: ${record.reference ? safeText(record.reference) : "Haikutolewa"}`,
        `Tarehe ya malipo: ${dateLabel(record.paidAt, language)}`,
        "",
        `Imerekodiwa na: ${safeText(record.lease.tenant.owner.name)}`,
        "Saini ya mwenye nyumba: __________________________",
      ];

    const document = await PDFDocument.create();
    document.setTitle(`MpangajiLink receipt ${receiptNumber}`);
    document.setAuthor("MpangajiLink");
    const font = await document.embedFont(StandardFonts.Helvetica);
    const boldFont = await document.embedFont(StandardFonts.HelveticaBold);
    const width = 595.28;
    const height = 841.89;
    const margin = 52;
    const fontSize = 11;
    const lineHeight = 18;
    let page = document.addPage([width, height]);
    let y = height - margin;
    for (let index = 0; index < details.length; index += 1) {
      const line = safeText(details[index]);
      const isHeading = index === 0;
      const selectedFont = isHeading ? boldFont : font;
      for (const segment of wrapText(line, selectedFont, fontSize, width - margin * 2)) {
        if (y < margin + lineHeight) {
          page = document.addPage([width, height]);
          y = height - margin;
        }
        page.drawText(segment, {
          x: margin,
          y,
          size: isHeading ? 16 : fontSize,
          font: selectedFont,
          color: rgb(0.13, 0.26, 0.21),
        });
        y -= lineHeight + (segment === "" ? 5 : 0);
      }
    }

    return new NextResponse(Buffer.from(await document.save()), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="mpangajilink-receipt-${record.id}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Failed to generate payment receipt PDF:", error);
    return NextResponse.json({ error: language === "en" ? "Could not generate the receipt." : "Imeshindikana kutengeneza stakabadhi." }, { status: 500 });
  }
}
