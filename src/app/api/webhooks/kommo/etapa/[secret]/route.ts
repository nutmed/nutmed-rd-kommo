import { after, NextRequest, NextResponse } from "next/server";
import { KommoClient, KommoError, safeKommoErrorDetail } from "@/lib/kommo";
import { botsToStop, stageChangesFromKommoWebhook } from "@/lib/stage-bots";

export const runtime = "nodejs";
export const maxDuration = 30;

// Webhook da conta Kommo ("Etapa do lead alterada"): quando o vendedor muda o
// lead de etapa na mão, para os robôs RD 1/RD 2/RD 3 das outras etapas, para eles
// não mandarem mensagem nem moverem o lead de volta depois.
// Movimento em massa: no máximo 40 leads por webhook, para não estourar o limite
// da Kommo e derrubar a entrada de leads da RD.
const MAX_LEADS = 40;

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

  const changes = stageChangesFromKommoWebhook(await request.text(), request.headers.get("content-type") ?? "");
  const manual = changes.filter((change) => change.modifiedUserId).slice(0, MAX_LEADS);
  const stops = botsToStop(manual);
  if (!stops.length) return NextResponse.json({ ok: true, stops: 0, ignored: changes.length });

  after(async () => {
    const kommo = new KommoClient(token, subdomain);
    const results: Array<{ leadId: number; botId: number; status: string | number }> = [];
    for (const stop of stops) {
      try {
        await kommo.stopBot(stop.botId, stop.leadId);
        results.push({ ...stop, status: "ok" });
      } catch (error) {
        // Robô que não estava rodando no lead: a Kommo recusa e não há nada a fazer.
        const status = error instanceof KommoError ? error.status : "erro";
        const detail = error instanceof KommoError ? safeKommoErrorDetail(error.detail) : undefined;
        results.push({ ...stop, status });
        if (!(error instanceof KommoError) || error.status >= 500 || error.status === 401) {
          console.error("Kommo webhook de etapa falhou", JSON.stringify({ ...stop, status, detail }));
        }
      }
    }
    console.info("Kommo webhook de etapa", JSON.stringify(results));
  });

  return NextResponse.json({ ok: true, stops: stops.length });
}

// A Kommo testa a URL ao salvar o webhook.
export async function GET() {
  return NextResponse.json({ ok: true });
}

export async function HEAD() {
  return new NextResponse(null, { status: 200 });
}
