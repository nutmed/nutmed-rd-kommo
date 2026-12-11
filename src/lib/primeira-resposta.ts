import { KommoClient } from "@/lib/kommo";

// Primeira resposta da vendedora: o robô "Primeira resposta 2h" entra quando o
// lead chega em CONTATO ESTABELECIDO, espera o expediente (9h–18h) e mais 2h, e
// chama o app. Se a vendedora responsável (Bárbara) ainda não mandou nenhuma
// mensagem para o lead, o lead passa para outro vendedor (Fernando).
// Vale só no começo: se ela já falou com o lead alguma vez, nada muda.

export const CONTATO_ESTABELECIDO_STATUS_ID = 114310111;
const DEFAULT_FROM_USER_ID = 16147051; // Bárbara
const DEFAULT_TO_USER_ID = 16147035; // Fernando

export function primeiraRespostaUsers(env: Record<string, string | undefined> = process.env) {
  const from = Number(env.PRIMEIRA_RESPOSTA_DE_USER_ID) || DEFAULT_FROM_USER_ID;
  const to = Number(env.PRIMEIRA_RESPOSTA_PARA_USER_ID) || DEFAULT_TO_USER_ID;
  return { from, to };
}

export const PRIMEIRA_RESPOSTA_NOTE =
  "Lead passado automaticamente: a vendedora responsável não respondeu o lead em 2h (horário comercial).";

export type PrimeiraRespostaResult =
  | { leadId: number; status: "transferred"; from: number; to: number; tasks: number; contacts: number }
  | { leadId: number; status: "skipped"; reason: string };

export async function checkPrimeiraResposta(
  kommo: KommoClient,
  leadId: number,
  users = primeiraRespostaUsers(),
): Promise<PrimeiraRespostaResult> {
  const lead = await kommo.getLead(leadId, ["contacts"]);
  if (!lead) return { leadId, status: "skipped", reason: "lead não encontrado" };
  if (lead.responsible_user_id !== users.from) return { leadId, status: "skipped", reason: "outro responsável" };
  if (lead.closed_at || lead.status_id !== CONTATO_ESTABELECIDO_STATUS_ID) {
    return { leadId, status: "skipped", reason: "lead fora de Contato estabelecido" };
  }

  // Mensagens enviadas pela vendedora desde que o lead foi criado (as do robô têm autor 0).
  const since = lead.created_at ?? Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
  const answered = await kommo.userSentMessageToLead(users.from, leadId, since);
  if (answered) return { leadId, status: "skipped", reason: "vendedora já respondeu" };

  await kommo.setLeadResponsible(leadId, users.to);

  let contacts = 0;
  for (const contact of lead._embedded?.contacts ?? []) {
    const full = await kommo.getContact(contact.id);
    if (full?.responsible_user_id === users.from) {
      await kommo.setContactResponsible(contact.id, users.to);
      contacts += 1;
    }
  }

  const openTasks = (await kommo.getOpenLeadTasks(leadId)).filter((task) => task.responsible_user_id === users.from);
  for (const task of openTasks) await kommo.setTaskResponsible(task.id, users.to);
  if (!openTasks.length) {
    await kommo.createTask({
      text: "Acompanhar: lead passado para você (sem resposta em 2h). Responda o lead no WhatsApp.",
      completeTill: Math.floor(Date.now() / 1000) + 10 * 60,
      leadId,
      responsibleUserId: users.to,
    });
  }

  await kommo.addLeadNote(leadId, PRIMEIRA_RESPOSTA_NOTE);
  return { leadId, status: "transferred", from: users.from, to: users.to, tasks: openTasks.length, contacts };
}
