import { NextRequest, NextResponse } from "next/server";
import { KommoClient, KommoError, safeKommoErrorDetail } from "@/lib/kommo";
import { createRetomarTask, leadIdFromRequest, parseRetomarDias } from "@/lib/retomar";

export const runtime = "nodejs";
export const maxDuration = 30;

// Webhook do robô de follow-up (proposta enviada): o lead escolheu "Mais pra frente"
// e um prazo (30, 90 ou 180 dias). Cria a tarefa "Retomar contato" para o vendedor.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ secret: string; dias: string }> },
) {
  const { secret, dias: diasParam } = await context.params;
  const configuredSecret = process.env.KOMMO_WEBHOOK_SECRET || process.env.RD_WEBHOOK_SECRET;
  if (!configuredSecret || secret !== configuredSecret) {
    return NextResponse.json({ ok: false, error: "Webhook não autorizado." }, { status: 401 });
  }

  const dias = parseRetomarDias(diasParam);
  if (!dias) return NextResponse.json({ ok: false, error: "Prazo inválido." }, { status: 400 });

  const subdomain = process.env.KOMMO_SUBDOMAIN;
  const token = process.env.KOMMO_LONG_LIVED_TOKEN;
  if (!subdomain || !token) {
    return NextResponse.json({ ok: false, error: "Kommo não configurada." }, { status: 500 });
  }

  const rawBody = await request.text();
  const contentType = request.headers.get("content-type") ?? "";
  const leadId = leadIdFromRequest(rawBody, contentType, new URL(request.url));
  if (!leadId) {
    // Registra só os nomes dos campos para ajustar o formato, nunca os valores.
    const keys = rawBody.trim().startsWith("{")
      ? (() => { try { return Object.keys(JSON.parse(rawBody)); } catch { return []; } })()
      : [...new URLSearchParams(rawBody).keys()];
    console.warn("Kommo webhook retomar sem lead", JSON.stringify({ contentType, keys: keys.slice(0, 30) }));
    // Responde 200: a Kommo testa a URL ao salvar o robô (sem lead) e recusa respostas de erro.
    return NextResponse.json({ ok: true, ignored: "Lead não identificado." });
  }

  try {
    const result = await createRetomarTask(new KommoClient(token, subdomain), leadId, dias);
    console.info("Kommo webhook retomar", JSON.stringify(result));
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    const kommo = error instanceof KommoError
      ? { status: error.status, operation: error.operation, detail: safeKommoErrorDetail(error.detail) }
      : undefined;
    console.error("Kommo webhook retomar falhou", JSON.stringify({ leadId, message, kommo }));
    return NextResponse.json({ ok: false, error: "Falha ao criar a tarefa." }, { status: 502 });
  }
}

// A Kommo testa a URL ao salvar o robô; responder 200 também a GET/HEAD evita o erro de "URL inválida".
export function GET() {
  return NextResponse.json({ ok: true });
}

export function HEAD() {
  return new Response(null, { status: 200 });
}
