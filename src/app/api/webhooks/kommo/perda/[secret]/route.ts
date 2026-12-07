import { after, NextRequest, NextResponse } from "next/server";
import { KommoClient, KommoError, safeKommoErrorDetail } from "@/lib/kommo";
import { applyLossReasons, leadsFromKommoWebhook, leadsMovedByRobot } from "@/lib/loss-reason";

export const runtime = "nodejs";
export const maxDuration = 30;

// Webhook da Kommo (etapa Fechado-perdido): grava o motivo de perda a partir da
// etiqueta "Motivo: ..." que o robô coloca no lead. Responde na hora e processa
// alguns segundos depois, porque o robô pode pôr a etiqueta logo após mover o lead.
const PROCESS_DELAY_MS = 5000;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ secret: string }> },
) {
  const { secret } = await context.params;
  const configuredSecret = process.env.KOMMO_WEBHOOK_SECRET || process.env.RD_WEBHOOK_SECRET;
  if (!configuredSecret || secret !== configuredSecret) {
    return NextResponse.json({ ok: false, error: "Webhook não autorizado." }, { status: 401 });
  }

  const subdomain = process.env.KOMMO_SUBDOMAIN;
  const token = process.env.KOMMO_LONG_LIVED_TOKEN;
  if (!subdomain || !token) {
    return NextResponse.json({ ok: false, error: "Kommo não configurada." }, { status: 500 });
  }

  const received = leadsFromKommoWebhook(await request.text(), request.headers.get("content-type") ?? "");
  const leadIds = leadsMovedByRobot(received);
  if (!leadIds.length) return NextResponse.json({ ok: true, leads: 0, ignored: received.length });
  // Lote grande demais para o tempo da função: grava só os primeiros, sem estourar o limite da Kommo.
  leadIds.splice(40);

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, PROCESS_DELAY_MS));
    try {
      const results = await applyLossReasons(new KommoClient(token, subdomain), leadIds);
      console.info("Kommo webhook de perda", JSON.stringify(results));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro desconhecido";
      const kommo = error instanceof KommoError
        ? { status: error.status, operation: error.operation, detail: safeKommoErrorDetail(error.detail) }
        : undefined;
      console.error("Kommo webhook de perda falhou", JSON.stringify({ message, kommo }));
    }
  });

  return NextResponse.json({ ok: true, leads: leadIds.length });
}
