import { describe, expect, it } from "vitest";
import { decideLossReason, leadIdsFromKommoWebhook, leadsFromKommoWebhook, leadsMovedByRobot, reasonNameFromTags } from "../src/lib/loss-reason";
import type { KommoLead } from "../src/lib/kommo-types";

const reasons = [
  { id: 40191203, name: "Sem resposta no WhatsApp" },
  { id: 40191211, name: "Sem interesse no momento" },
];

const lead = (overrides: Partial<KommoLead> = {}): KommoLead => ({
  id: 10,
  name: "Pós Nutrição Clínica",
  pipeline_id: 1,
  status_id: 143,
  loss_reason_id: null,
  _embedded: { tags: [{ id: 1, name: "RD" }, { id: 2, name: "Motivo: Sem resposta no WhatsApp" }] },
  ...overrides,
});

describe("webhook de perda da Kommo", () => {
  it("lê os leads do formato de formulário", () => {
    const body = "leads%5Bstatus%5D%5B0%5D%5Bid%5D=111&leads%5Bstatus%5D%5B0%5D%5Bstatus_id%5D=143&leads%5Bstatus%5D%5B1%5D%5Bid%5D=222&account%5Bid%5D=9";
    expect(leadIdsFromKommoWebhook(body, "application/x-www-form-urlencoded")).toEqual([111, 222]);
  });

  it("lê os leads do formato JSON", () => {
    const body = JSON.stringify({ leads: { status: [{ id: 333, status_id: 143 }] } });
    expect(leadIdsFromKommoWebhook(body, "application/json")).toEqual([333]);
  });

  it("acha o motivo pela etiqueta, sem ligar para maiúsculas e acentos", () => {
    expect(reasonNameFromTags([{ name: "motivo:  Sem interesse no momento " }])).toBe("Sem interesse no momento");
    expect(reasonNameFromTags([{ name: "RD" }])).toBeUndefined();
  });

  it("grava o motivo da etiqueta em lead perdido sem motivo", () => {
    expect(decideLossReason(lead(), reasons)).toEqual({ leadId: 10, status: "set", lossReasonId: 40191203 });
  });

  it("não mexe em lead que já tem motivo (vendedor escolheu)", () => {
    expect(decideLossReason(lead({ loss_reason_id: 40191211 }), reasons).status).toBe("skipped");
  });

  it("não mexe em lead fora de perdido", () => {
    expect(decideLossReason(lead({ status_id: 999 }), reasons).status).toBe("skipped");
  });

  it("ignora etiqueta com motivo não cadastrado", () => {
    const result = decideLossReason(lead({ _embedded: { tags: [{ id: 3, name: "Motivo: Outro" }] } }), reasons);
    expect(result).toMatchObject({ status: "skipped" });
  });
});

describe("webhook de perda: mudança em massa feita por pessoa", () => {
  it("ignora lead movido na mão e mantém o do robô (formulário)", () => {
    const body = [
      "leads%5Bstatus%5D%5B0%5D%5Bid%5D=111",
      "leads%5Bstatus%5D%5B0%5D%5Bmodified_user_id%5D=15639355",
      "leads%5Bstatus%5D%5B1%5D%5Bid%5D=222",
      "leads%5Bstatus%5D%5B1%5D%5Bmodified_user_id%5D=0",
    ].join("&");
    const leads = leadsFromKommoWebhook(body, "application/x-www-form-urlencoded");
    expect(leads).toEqual([{ id: 111, modifiedUserId: 15639355 }, { id: 222, modifiedUserId: 0 }]);
    expect(leadsMovedByRobot(leads)).toEqual([222]);
  });

  it("sem modified_user_id no webhook, processa normalmente", () => {
    const body = JSON.stringify({ leads: { status: [{ id: 333, status_id: 143 }] } });
    expect(leadsMovedByRobot(leadsFromKommoWebhook(body, "application/json"))).toEqual([333]);
  });
});
