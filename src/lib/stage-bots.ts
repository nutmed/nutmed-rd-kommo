// Quando o vendedor muda o lead de etapa na mão, o robô da etapa anterior não
// para sozinho na Kommo (ele continua esperando e depois manda mensagem ou move o
// lead de volta). Este módulo decide quais robôs parar a cada mudança de etapa.

// Robô de cada etapa do Funil NutMed: etapa (status_id) → Salesbot.
export const STAGE_BOTS: Record<number, number> = {
  114310103: 23532, // NOVOS LEADS RD → RD 1 - Boas-vindas
  114310107: 23534, // TENTATIVA DE CONTATO → RD 2 - Tentativa de contato
  114310111: 25172, // CONTATO ESTABELECIDO → Primeira resposta 2h (lead passa ao Fernando se a Bárbara não responder)
  114310115: 23566, // PROPOSTA ENVIADA → RD 3 - Follow-up da proposta
  115403963: 23566, // FOLLOW-UP PROGRAMADO → RD 3 continua esperando a data escolhida
};

export type StageChange = { id: number; statusId: number; modifiedUserId?: number };

// Lê "etapa alterada" do webhook da Kommo (formulário ou JSON).
// Se o mesmo lead vier mais de uma vez, vale a última etapa.
export function stageChangesFromKommoWebhook(rawBody: string, contentType = ""): StageChange[] {
  const changes = new Map<number, StageChange>();
  const add = (id: unknown, statusId: unknown, modifiedBy: unknown) => {
    const leadId = Number(id);
    const status = Number(statusId);
    if (!Number.isInteger(leadId) || leadId <= 0 || !Number.isInteger(status) || status <= 0) return;
    const user = modifiedBy === undefined || modifiedBy === null || modifiedBy === "" ? undefined : Number(modifiedBy);
    changes.set(leadId, { id: leadId, statusId: status, modifiedUserId: Number.isFinite(user) ? user : undefined });
  };

  const trimmed = rawBody.trim();
  if (!trimmed) return [];

  if (contentType.includes("json") || trimmed.startsWith("{")) {
    try {
      const body = JSON.parse(trimmed) as { leads?: { status?: unknown } };
      const group = body.leads?.status;
      const items = Array.isArray(group) ? group : Object.values((group ?? {}) as Record<string, unknown>);
      for (const item of items) {
        const lead = item as { id?: unknown; status_id?: unknown; modified_user_id?: unknown };
        add(lead?.id, lead?.status_id, lead?.modified_user_id);
      }
      return [...changes.values()];
    } catch {
      // Cai para o formato de formulário.
    }
  }

  const slots = new Map<string, { id?: string; statusId?: string; modifiedBy?: string }>();
  for (const [key, value] of new URLSearchParams(trimmed)) {
    const match = /^leads\[status\]\[(\d+)\]\[(id|status_id|modified_user_id)\]$/.exec(key);
    if (!match) continue;
    const slot = slots.get(match[1]) ?? {};
    if (match[2] === "id") slot.id = value;
    else if (match[2] === "status_id") slot.statusId = value;
    else slot.modifiedBy = value;
    slots.set(match[1], slot);
  }
  for (const slot of slots.values()) add(slot.id, slot.statusId, slot.modifiedBy);
  return [...changes.values()];
}

// Só mudança feita por uma pessoa para os robôs. Quando o próprio robô move o
// lead (modified_user_id 0), ele segue o fluxo dele (ex.: resposta → Contato
// estabelecido → tarefa e mensagem no próximo dia útil).
// Para cada lead movido na mão, para os robôs das outras etapas; o robô da etapa
// nova (se houver) continua, porque ele acabou de começar pelo gatilho da etapa.
export function botsToStop(changes: StageChange[], stageBots: Record<number, number> = STAGE_BOTS) {
  const allBots = [...new Set(Object.values(stageBots))];
  return changes
    .filter((change) => change.modifiedUserId)
    .flatMap((change) => allBots
      .filter((botId) => botId !== stageBots[change.statusId])
      .map((botId) => ({ leadId: change.id, botId })));
}
