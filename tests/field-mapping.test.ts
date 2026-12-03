import { describe, expect, it } from "vitest";
import { buildLeadCustomFields, buildNamedCustomFields } from "../src/lib/field-mapping";

describe("mapeamento dos campos da oportunidade", () => {
  it("mapeia campos do RD para campos de mesmo nome na Kommo", () => {
    const result = buildLeadCustomFields([
      { id: 10, name: "Mensagem", type: "textarea" },
      { id: 11, name: "UTM_SOURCE", type: "text" },
      {
        id: 12,
        name: "Interesse",
        type: "select",
        enums: [{ id: 1, value: "Consulta" }, { id: 2, value: "Exame" }],
      },
    ], {
      product: "NUTMED",
      source: "RD Station",
      event: "nutmed-geral",
      utmSource: "google",
      custom: { cf_mensagem: "Quero agendar", Interesse: "exame" },
    });

    expect(result.fields).toContainEqual({ field_id: 10, values: [{ value: "Quero agendar" }] });
    expect(result.fields).toContainEqual({ field_id: 11, values: [{ value: "google" }] });
    expect(result.fields).toContainEqual({ field_id: 12, values: [{ value: "Exame", enum_id: 2 }] });
  });

  it("gera aviso sem bloquear quando o campo não existe na Kommo", () => {
    const result = buildLeadCustomFields([], {
      product: "NUTMED",
      source: "RD Station",
      event: "nutmed-geral",
      custom: { cf_campo_inexistente: "x" },
    });
    expect(result.fields).toEqual([]);
    expect(result.warnings).toContain("Campo RD sem correspondente na Kommo: cf_campo_inexistente");
  });

  it("preenche o campo Curso com o nome do produto da rota", () => {
    const result = buildLeadCustomFields([{ id: 20, name: "Curso", type: "text" }], {
      product: "Pós Nutrição de Precisão",
      source: "Landing Page",
      event: "lp-pos-nutricao-de-precisao",
      custom: {},
    });
    expect(result.fields).toContainEqual({ field_id: 20, values: [{ value: "Pós Nutrição de Precisão" }] });
  });

  it("mapeia campos nomeados", () => {
    const result = buildNamedCustomFields([{ id: 1, name: "Cidade", type: "text" }], [
      { names: ["Cidade"], value: "Curitiba" },
    ]);
    expect(result.fields).toEqual([{ field_id: 1, values: [{ value: "Curitiba" }] }]);
  });
});

describe("campos do robô da Leadster", () => {
  const kommoFields = [
    { id: 1, name: "Curso", type: "text" },
    { id: 2, name: "Você é", type: "text" },
    { id: 3, name: "O que te faz buscar essa pós agora?", type: "text" },
    { id: 4, name: "Quando pretende começar?", type: "text" },
  ];

  it.each([
    ["identificadores", {
      cf_curso_leadster: "Pós Nutrição Clínica (EAD)",
      cf_formacao_leadster: "Já sou nutricionista formado(a)",
      cf_motivacao_leadster: "Quero me especializar",
      cf_inicio_leadster: "Na próxima turma",
    }],
    ["rótulos", {
      "Curso de interesse": "Pós Nutrição Clínica (EAD)",
      "Você já é formado(a)?": "Já sou nutricionista formado(a)",
      "O que te faz buscar essa pós agora?": "Quero me especializar",
      "Quando pretende começar?": "Na próxima turma",
    }],
  ])("mapeia as respostas pelos %s do RD", (_label, custom) => {
    const result = buildLeadCustomFields(kommoFields, {
      product: "Pós Nutrição Clínica Ambulatorial e Hospitalar",
      source: "Landing Page",
      event: "Pós Nutrição Clínica (EAD)",
      custom,
    });
    expect(result.fields).toEqual([
      { field_id: 1, values: [{ value: "Pós Nutrição Clínica Ambulatorial e Hospitalar" }] },
      { field_id: 2, values: [{ value: "Já sou nutricionista formado(a)" }] },
      { field_id: 3, values: [{ value: "Quero me especializar" }] },
      { field_id: 4, values: [{ value: "Na próxima turma" }] },
    ]);
    expect(result.warnings.filter((w) => w.includes("sem correspondente"))).toEqual([]);
  });
});
