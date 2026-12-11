import { describe, expect, it } from "vitest";
import { botsToStop, stageChangesFromKommoWebhook } from "../src/lib/stage-bots";

const TENTATIVA = 114310107;
const PROPOSTA = 114310115;
const CONTATO = 114310111;

describe("parar robôs quando o vendedor muda a etapa", () => {
  it("lê a mudança de etapa e quem mudou, do formulário da Kommo", () => {
    const body = new URLSearchParams({
      "leads[status][0][id]": "5934482",
      "leads[status][0][status_id]": String(PROPOSTA),
      "leads[status][0][old_status_id]": String(TENTATIVA),
      "leads[status][0][modified_user_id]": "16147035",
      "leads[status][1][id]": "77",
      "leads[status][1][status_id]": String(TENTATIVA),
      "leads[status][1][modified_user_id]": "0",
      "account[id]": "9",
    }).toString();
    expect(stageChangesFromKommoWebhook(body, "application/x-www-form-urlencoded")).toEqual([
      { id: 5934482, statusId: PROPOSTA, modifiedUserId: 16147035 },
      { id: 77, statusId: TENTATIVA, modifiedUserId: 0 },
    ]);
  });

  it("lead movido na mão para Proposta: para RD 1, RD 2 e Primeira resposta, mantém RD 3", () => {
    expect(botsToStop([{ id: 1, statusId: PROPOSTA, modifiedUserId: 5 }])).toEqual([
      { leadId: 1, botId: 23532 },
      { leadId: 1, botId: 23534 },
      { leadId: 1, botId: 25172 },
    ]);
  });

  it("lead movido na mão para Contato: para RD 1/2/3, mantém Primeira resposta", () => {
    expect(botsToStop([{ id: 2, statusId: CONTATO, modifiedUserId: 5 }]).map((s) => s.botId)).toEqual([23532, 23534, 23566]);
  });

  it("não mexe quando foi o próprio robô que moveu o lead", () => {
    expect(botsToStop([{ id: 3, statusId: CONTATO, modifiedUserId: 0 }])).toEqual([]);
    expect(botsToStop([{ id: 4, statusId: CONTATO }])).toEqual([]);
  });

  it("mantém o RD 3 quando o lead vai para FOLLOW-UP PROGRAMADO", () => {
    expect(botsToStop([{ id: 5, statusId: 115403963, modifiedUserId: 5 }]).map((s) => s.botId)).toEqual([23532, 23534, 25172]);
  });
});
