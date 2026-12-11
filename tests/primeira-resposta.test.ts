import { describe, expect, it, vi } from "vitest";
import type { KommoClient } from "@/lib/kommo";
import { checkPrimeiraResposta, CONTATO_ESTABELECIDO_STATUS_ID, primeiraRespostaUsers } from "@/lib/primeira-resposta";

const users = { from: 1, to: 2 };

function fakeKommo(overrides: Partial<Record<string, unknown>> = {}) {
  const kommo = {
    getLead: vi.fn(async () => ({
      id: 10, name: "L", pipeline_id: 5, status_id: CONTATO_ESTABELECIDO_STATUS_ID, responsible_user_id: 1, created_at: 1000,
      _embedded: { contacts: [{ id: 77 }] },
    })),
    userSentMessageToLead: vi.fn(async () => false),
    setLeadResponsible: vi.fn(async () => undefined),
    getContact: vi.fn(async () => ({ id: 77, name: "C", responsible_user_id: 1 })),
    setContactResponsible: vi.fn(async () => undefined),
    getOpenLeadTasks: vi.fn(async () => [{ id: 300, responsible_user_id: 1 }, { id: 301, responsible_user_id: 9 }]),
    setTaskResponsible: vi.fn(async () => undefined),
    createTask: vi.fn(async () => 1),
    addLeadNote: vi.fn(async () => undefined),
    ...overrides,
  };
  return kommo as unknown as KommoClient & typeof kommo;
}

describe("primeira resposta em 2h", () => {
  it("passa lead, contato e tarefas dela quando ela não respondeu", async () => {
    const kommo = fakeKommo();
    const result = await checkPrimeiraResposta(kommo, 10, users);
    expect(result).toMatchObject({ status: "transferred", tasks: 1, contacts: 1 });
    expect(kommo.userSentMessageToLead).toHaveBeenCalledWith(1, 10, 1000);
    expect(kommo.setLeadResponsible).toHaveBeenCalledWith(10, 2);
    expect(kommo.setContactResponsible).toHaveBeenCalledWith(77, 2);
    expect(kommo.setTaskResponsible).toHaveBeenCalledTimes(1);
    expect(kommo.setTaskResponsible).toHaveBeenCalledWith(300, 2);
    expect(kommo.createTask).not.toHaveBeenCalled();
    expect(kommo.addLeadNote).toHaveBeenCalled();
  });

  it("cria tarefa para o novo vendedor se ela não tinha tarefa aberta", async () => {
    const kommo = fakeKommo({ getOpenLeadTasks: vi.fn(async () => []) });
    await checkPrimeiraResposta(kommo, 10, users);
    expect(kommo.createTask).toHaveBeenCalledWith(expect.objectContaining({ leadId: 10, responsibleUserId: 2 }));
  });

  it("não mexe se ela já respondeu alguma vez", async () => {
    const kommo = fakeKommo({ userSentMessageToLead: vi.fn(async () => true) });
    expect(await checkPrimeiraResposta(kommo, 10, users)).toMatchObject({ status: "skipped" });
    expect(kommo.setLeadResponsible).not.toHaveBeenCalled();
  });

  it("não mexe se o lead já é de outra pessoa ou saiu de Contato estabelecido", async () => {
    const other = fakeKommo({ getLead: vi.fn(async () => ({ id: 10, status_id: CONTATO_ESTABELECIDO_STATUS_ID, responsible_user_id: 2 })) });
    expect(await checkPrimeiraResposta(other, 10, users)).toMatchObject({ status: "skipped", reason: "outro responsável" });
    const moved = fakeKommo({ getLead: vi.fn(async () => ({ id: 10, status_id: 999, responsible_user_id: 1 })) });
    expect(await checkPrimeiraResposta(moved, 10, users)).toMatchObject({ status: "skipped" });
    expect(other.setLeadResponsible).not.toHaveBeenCalled();
    expect(moved.setLeadResponsible).not.toHaveBeenCalled();
  });

  it("usa Bárbara → Fernando por padrão e aceita variáveis", () => {
    expect(primeiraRespostaUsers({})).toEqual({ from: 16147051, to: 16147035 });
    expect(primeiraRespostaUsers({ PRIMEIRA_RESPOSTA_DE_USER_ID: "5", PRIMEIRA_RESPOSTA_PARA_USER_ID: "6" })).toEqual({ from: 5, to: 6 });
  });
});
