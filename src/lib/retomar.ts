import { KommoClient } from "@/lib/kommo";
import { leadIdsFromKommoWebhook } from "@/lib/loss-reason";

// Botão "Mais pra frente" do robô de follow-up (proposta enviada): o lead escolhe
// em quanto tempo quer retomar e o app cria a tarefa "Retomar contato" na agenda
// do vendedor responsável. O robô só consegue prazos de até 3 dias, por isso a API.
export const RETOMAR_DIAS = [30, 90, 180] as const;
export type RetomarDias = (typeof RETOMAR_DIAS)[number];

// Horário da tarefa: 9h de Brasília (UTC-3, sem horário de verão).
const TASK_HOUR_UTC = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseRetomarDias(value: string): RetomarDias | undefined {
  const dias = Number(value);
  return (RETOMAR_DIAS as readonly number[]).includes(dias) ? (dias as RetomarDias) : undefined;
}

// Data da tarefa: hoje (Brasília) + dias, às 9h; sábado e domingo vão para segunda.
export function retomarDueDate(now: Date, dias: number): Date {
  const brasilia = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const due = new Date(Date.UTC(
    brasilia.getUTCFullYear(), brasilia.getUTCMonth(), brasilia.getUTCDate() + dias, TASK_HOUR_UTC,
  ));
  const weekday = due.getUTCDay();
  if (weekday === 6) return new Date(due.getTime() + 2 * DAY_MS);
  if (weekday === 0) return new Date(due.getTime() + DAY_MS);
  return due;
}

export function retomarTaskText(dias: number): string {
  const prazo = dias === 30 ? "em até 30 dias" : `em até ${dias / 30} meses`;
  return `Retomar contato: o lead pediu para conversar ${prazo} (follow-up da proposta). Use o modelo followup_retomada_contato.`;
}

// Aceita os formatos de webhook da Kommo (leads[...][0][id]), JSON com lead_id
// (também dentro de "data") e ?lead_id= na URL.
export function leadIdFromRequest(rawBody: string, contentType: string, url: URL): number | undefined {
  const valid = (value: unknown) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : undefined;
  };
  const fromQuery = valid(url.searchParams.get("lead_id"));
  if (fromQuery) return fromQuery;

  const fromLeads = leadIdsFromKommoWebhook(rawBody, contentType)[0];
  if (fromLeads) return fromLeads;

  const trimmed = rawBody.trim();
  if (trimmed.startsWith("{")) {
    try {
      const body = JSON.parse(trimmed) as Record<string, unknown>;
      const data = (body.data ?? {}) as Record<string, unknown>;
      return valid(body.lead_id) ?? valid(data.lead_id) ?? valid(body.entity_id) ?? valid(data.entity_id);
    } catch {
      return undefined;
    }
  }
  const form = new URLSearchParams(trimmed);
  return valid(form.get("lead_id")) ?? valid(form.get("data[lead_id]")) ?? valid(form.get("entity_id"));
}

export type RetomarResult =
  | { leadId: number; status: "created"; taskId?: number; completeTill: number }
  | { leadId: number; status: "skipped"; reason: string };

export async function createRetomarTask(
  kommo: KommoClient,
  leadId: number,
  dias: RetomarDias,
  now = new Date(),
): Promise<RetomarResult> {
  const lead = await kommo.getLead(leadId);
  if (!lead) return { leadId, status: "skipped", reason: "lead não encontrado" };
  const completeTill = Math.floor(retomarDueDate(now, dias).getTime() / 1000);
  const taskId = await kommo.createTask({
    text: retomarTaskText(dias),
    completeTill,
    leadId,
    responsibleUserId: lead.responsible_user_id,
  });
  return { leadId, status: "created", taskId, completeTill };
}
