import { KommoClient } from "@/lib/kommo";
import type { KommoLead } from "@/lib/kommo-types";
import { normalizeText } from "@/lib/normalize";

// Status fixo da Kommo para "Fechado - perdido" em qualquer funil.
export const KOMMO_LOST_STATUS_ID = 143;

// O robô (Salesbot) não consegue gravar o motivo de perda. Ele põe a etiqueta
// "Motivo: <nome do motivo>" antes de mover o lead para perdido; este módulo lê a
// etiqueta e grava o motivo com o mesmo nome pela API.
export const LOSS_TAG_PREFIX = "motivo:";

// Extrai os IDs de lead de um webhook da Kommo, em JSON ou form-urlencoded
// (ex.: leads[status][0][id]=123).
export function leadIdsFromKommoWebhook(rawBody: string, contentType = ""): number[] {
  const ids = new Set<number>();
  const add = (value: unknown) => {
    const id = Number(value);
    if (Number.isInteger(id) && id > 0) ids.add(id);
  };

  const trimmed = rawBody.trim();
  if (!trimmed) return [];

  if (contentType.includes("json") || trimmed.startsWith("{")) {
    try {
      const body = JSON.parse(trimmed) as { leads?: Record<string, unknown> };
      for (const group of Object.values(body.leads ?? {})) {
        const items = Array.isArray(group) ? group : Object.values(group as Record<string, unknown>);
        for (const item of items) add((item as { id?: unknown })?.id);
      }
      return [...ids];
    } catch {
      // Cai para o formato de formulário.
    }
  }

  for (const [key, value] of new URLSearchParams(trimmed)) {
    if (/^leads\[[a-z_]+\]\[\d+\]\[id\]$/.test(key)) add(value);
  }
  return [...ids];
}

export function reasonNameFromTags(tags: Array<{ name: string }> = []): string | undefined {
  for (const tag of tags) {
    const name = tag.name.trim();
    if (normalizeText(name).startsWith(normalizeText(LOSS_TAG_PREFIX))) {
      const reason = name.slice(name.indexOf(":") + 1).trim();
      if (reason) return reason;
    }
  }
  return undefined;
}

export type LossReasonResult =
  | { leadId: number; status: "set"; lossReasonId: number }
  | { leadId: number; status: "skipped"; reason: string };

export function decideLossReason(
  lead: KommoLead,
  reasons: Array<{ id: number; name: string }>,
): LossReasonResult {
  if (lead.status_id !== KOMMO_LOST_STATUS_ID) return { leadId: lead.id, status: "skipped", reason: "Lead não está em perdido" };
  if (lead.loss_reason_id) return { leadId: lead.id, status: "skipped", reason: "Lead já tem motivo de perda" };
  const reasonName = reasonNameFromTags(lead._embedded?.tags);
  if (!reasonName) return { leadId: lead.id, status: "skipped", reason: "Sem etiqueta de motivo" };
  const match = reasons.find((item) => normalizeText(item.name) === normalizeText(reasonName));
  if (!match) return { leadId: lead.id, status: "skipped", reason: `Motivo não cadastrado na Kommo: ${reasonName}` };
  return { leadId: lead.id, status: "set", lossReasonId: match.id };
}

export async function applyLossReasons(kommo: KommoClient, leadIds: number[]): Promise<LossReasonResult[]> {
  if (!leadIds.length) return [];
  const reasons = await kommo.getLossReasons();
  const results: LossReasonResult[] = [];
  for (const id of leadIds) {
    const lead = await kommo.getLead(id);
    if (!lead) {
      results.push({ leadId: id, status: "skipped", reason: "Lead não encontrado" });
      continue;
    }
    const decision = decideLossReason(lead, reasons);
    if (decision.status === "set") await kommo.setLossReason(id, decision.lossReasonId);
    results.push(decision);
  }
  return results;
}
