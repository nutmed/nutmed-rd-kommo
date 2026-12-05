import { describe, expect, it } from "vitest";
import { leadIdFromRequest, parseRetomarDias, retomarDueDate, retomarTaskText } from "@/lib/retomar";

const url = (q = "") => new URL(`https://x.test/api/webhooks/kommo/retomar/s/30${q}`);

describe("retomar contato", () => {
  it("aceita só 30, 90 e 180 dias", () => {
    expect(parseRetomarDias("30")).toBe(30);
    expect(parseRetomarDias("90")).toBe(90);
    expect(parseRetomarDias("180")).toBe(180);
    expect(parseRetomarDias("365")).toBeUndefined();
    expect(parseRetomarDias("abc")).toBeUndefined();
  });

  it("marca às 9h de Brasília, dias corridos depois", () => {
    // Quarta 10/12/2026 15:00 BRT + 90 dias = quarta 10/03/2027, 9h BRT.
    const due = retomarDueDate(new Date("2026-12-10T18:00:00Z"), 90);
    expect(due.toISOString()).toBe("2027-03-10T12:00:00.000Z");
  });

  it("joga sábado e domingo para segunda", () => {
    // Quinta 03/12/2026 + 30 = sábado 02/01/2027 → segunda 04/01/2027.
    expect(retomarDueDate(new Date("2026-12-03T15:00:00Z"), 30).toISOString()).toBe("2027-01-04T12:00:00.000Z");
    // Sexta 04/12/2026 + 30 = domingo 03/01/2027 → segunda 04/01/2027.
    expect(retomarDueDate(new Date("2026-12-04T15:00:00Z"), 30).toISOString()).toBe("2027-01-04T12:00:00.000Z");
  });

  it("usa a data de Brasília perto da meia-noite UTC", () => {
    // 02:00 UTC de 11/12 ainda é 10/12 em Brasília.
    expect(retomarDueDate(new Date("2026-12-11T02:00:00Z"), 90).toISOString().slice(0, 10)).toBe("2027-03-10");
  });

  it("texto da tarefa", () => {
    expect(retomarTaskText(30)).toContain("em até 30 dias");
    expect(retomarTaskText(90)).toContain("em até 3 meses");
    expect(retomarTaskText(180)).toContain("em até 6 meses");
  });

  it("acha o lead em vários formatos", () => {
    expect(leadIdFromRequest("leads[status][0][id]=123", "application/x-www-form-urlencoded", url())).toBe(123);
    expect(leadIdFromRequest('{"lead_id": 456}', "application/json", url())).toBe(456);
    expect(leadIdFromRequest('{"data": {"lead_id": "789"}}', "application/json", url())).toBe(789);
    expect(leadIdFromRequest("", "", url("?lead_id=42"))).toBe(42);
    expect(leadIdFromRequest("foo=bar", "application/x-www-form-urlencoded", url())).toBeUndefined();
  });
});
