import { describe, expect, it } from "vitest";
import { routeForEvent } from "../src/config/products";

describe("rotas da NUTMED", () => {
  it("envia a rota geral para o funil e a etapa de entrada da NUTMED", () => {
    expect(routeForEvent("nutmed-geral")).toMatchObject({
      product: "NUTMED",
      source: "RD Station",
      pipelineName: "Funil NutMed",
      stageName: "NOVOS LEADS RD",
      tags: ["RD", "NUTMED"],
    });
  });

  it.each([
    ["lp-pos-nutricao-de-precisao", "Pós Nutrição de Precisão Funcional e Fitoterapia"],
    ["lp-pos-nutricao-clinica", "Pós Nutrição Clínica Ambulatorial e Hospitalar"],
    ["lp-pos-nutricao-esportiva", "Pós Nutrição Esportiva"],
    ["lp-pos-nutricao-materno-infantil", "Pós Nutrição Materno Infantil"],
    ["lp-pos-nutricao-oncologia", "Pós Nutrição em Oncologia"],
    ["Pós Nutrição de Precisão Funcional e Fitoterapia", "Pós Nutrição de Precisão Funcional e Fitoterapia"],
    ["Pós Nutrição Clínica Ambulatorial e Hospitalar", "Pós Nutrição Clínica Ambulatorial e Hospitalar"],
    ["Pós Nutrição Esportiva", "Pós Nutrição Esportiva"],
    ["Pós Nutrição Materno Infantil", "Pós Nutrição Materno Infantil"],
    ["Pós Nutrição em Oncologia", "Pós Nutrição em Oncologia"],
  ])("envia %s para o Funil NutMed como %s", (event, product) => {
    expect(routeForEvent(event)).toMatchObject({
      product,
      source: "Landing Page",
      pipelineName: "Funil NutMed",
      stageName: "NOVOS LEADS RD",
      tags: [product],
    });
  });

  it("ignora eventos não cadastrados", () => {
    expect(routeForEvent("[FORM] - Totem de Autoatendimento")).toBeUndefined();
  });
});

describe("LPs por modalidade (Presencial / EAD)", () => {
  it.each([
    ["pos-nutricao-de-precisao-presencial", "Pós Nutrição de Precisão Funcional e Fitoterapia", "Presencial"],
    ["pos-nutricao-de-precisao-ead", "Pós Nutrição de Precisão Funcional e Fitoterapia", "EAD"],
    ["pos-nutricao-clinica-presencial", "Pós Nutrição Clínica Ambulatorial e Hospitalar", "Presencial"],
    ["pos-nutricao-clinica-ead", "Pós Nutrição Clínica Ambulatorial e Hospitalar", "EAD"],
    ["pos-nutricao-esportiva-presencial", "Pós Nutrição Esportiva", "Presencial"],
    ["pos-nutricao-esportiva-ead", "Pós Nutrição Esportiva", "EAD"],
    ["pos-nutricao-materno-infantil-presencial", "Pós Nutrição Materno Infantil", "Presencial"],
    ["pos-nutricao-materno-infantil-ead", "Pós Nutrição Materno Infantil", "EAD"],
    ["pos-nutricao-oncologia-presencial", "Pós Nutrição em Oncologia", "Presencial"],
    ["pos-nutricao-oncologia-ead", "Pós Nutrição em Oncologia", "EAD"],
    ["Pós Nutrição Esportiva - Presencial", "Pós Nutrição Esportiva", "Presencial"],
    ["Pós em Nutrição Clínica Ambulatorial e Hospitalar (EAD)", "Pós Nutrição Clínica Ambulatorial e Hospitalar", "EAD"],
    ["LP Pós Nutrição em Oncologia EAD", "Pós Nutrição em Oncologia", "EAD"],
  ])("%s vira %s / %s", (event, product, modality) => {
    expect(routeForEvent(event)).toMatchObject({
      product,
      modality,
      source: "Landing Page",
      pipelineName: "Funil NutMed",
      stageName: "NOVOS LEADS RD",
      tags: [product, modality],
    });
  });

  it("conversão antiga, sem modalidade, continua só com a tag do curso", () => {
    const route = routeForEvent("Pós Nutrição Esportiva");
    expect(route?.modality).toBeUndefined();
    expect(route?.tags).toEqual(["Pós Nutrição Esportiva"]);
  });

  it("não confunde 'ead' dentro de outra palavra", () => {
    expect(routeForEvent("pos-nutricao-esportiva-leads")?.modality).toBeUndefined();
  });
});

describe("MBAs (só EAD) e pós só presencial", () => {
  it.each([
    ["mba-gestao-da-qualidade", "MBA Gestão da Qualidade e Segurança de Alimentos", "EAD"],
    ["MBA Gestão da Qualidade e Segurança de Alimentos - EAD", "MBA Gestão da Qualidade e Segurança de Alimentos", "EAD"],
    ["mba-gestao-de-uan", "MBA Gestão de Negócios de Alimentação e Nutrição", "EAD"],
    ["MBA Gestão de Negócios de Alimentação e Nutrição - EAD", "MBA Gestão de Negócios de Alimentação e Nutrição", "EAD"],
    ["pos-nutricao-saude-da-mulher", "Pós Nutrição em Saúde da Mulher", "Presencial"],
    ["Pós Nutrição em Saúde da Mulher - Presencial", "Pós Nutrição em Saúde da Mulher", "Presencial"],
    ["pos-terapia-alimentar", "Pós Terapia Alimentar", "Presencial"],
    ["Pós Terapia Alimentar - Presencial", "Pós Terapia Alimentar", "Presencial"],
  ])("%s vira %s / %s", (event, product, modality) => {
    expect(routeForEvent(event)).toMatchObject({ product, modality, stageName: "NOVOS LEADS RD", tags: [product, modality] });
  });

  it("terapia alimentar não vira fitoterapia", () => {
    expect(routeForEvent("pos-nutricao-de-precisao-ead")?.product).toBe("Pós Nutrição de Precisão Funcional e Fitoterapia");
  });
});

describe("conversões do robô da Leadster", () => {
  it.each([
    ["Pós Nutrição de Precisão (Presencial)", "Pós Nutrição de Precisão Funcional e Fitoterapia", "Presencial"],
    ["Pós Nutrição de Precisão (EAD)", "Pós Nutrição de Precisão Funcional e Fitoterapia", "EAD"],
    ["Pós Nutrição Clínica (Presencial)", "Pós Nutrição Clínica Ambulatorial e Hospitalar", "Presencial"],
    ["Pós Nutrição Clínica (EAD)", "Pós Nutrição Clínica Ambulatorial e Hospitalar", "EAD"],
    ["Pós Nutrição Esportiva (Presencial)", "Pós Nutrição Esportiva", "Presencial"],
    ["Pós Nutrição Esportiva (EAD)", "Pós Nutrição Esportiva", "EAD"],
    ["Pós Nutrição Materno-Infantil (Presencial)", "Pós Nutrição Materno Infantil", "Presencial"],
    ["Pós Nutrição Materno-Infantil (EAD)", "Pós Nutrição Materno Infantil", "EAD"],
    ["Pós Nutrição em Oncologia (Presencial)", "Pós Nutrição em Oncologia", "Presencial"],
    ["Pós Nutrição em Oncologia (EAD)", "Pós Nutrição em Oncologia", "EAD"],
    ["Pós Saúde da Mulher (Presencial)", "Pós Nutrição em Saúde da Mulher", "Presencial"],
    ["Pós Terapia Alimentar (Presencial)", "Pós Terapia Alimentar", "Presencial"],
    ["MBA Qualidade e Segurança de Alimentos (EAD)", "MBA Gestão da Qualidade e Segurança de Alimentos", "EAD"],
    ["MBA Gestão de UAN (EAD)", "MBA Gestão de Negócios de Alimentação e Nutrição", "EAD"],
  ])("%s vira %s / %s", (event, product, modality) => {
    expect(routeForEvent(event)).toMatchObject({ product, modality, pipelineName: "Funil NutMed", tags: [product, modality] });
  });
});

describe("LPs novas da campanha 2027 (10/12/2026)", () => {
  it.each([
    ["Preparatório Concursos e Residências - Presencial", "Preparatório Concursos e Residências", "Presencial"],
    ["Preparatório Concursos e Residências - EAD", "Preparatório Concursos e Residências", "EAD"],
    ["Preparatório Concursos e Residências (Presencial)", "Preparatório Concursos e Residências", "Presencial"],
    ["Preparatório Concursos e Residências (EAD)", "Preparatório Concursos e Residências", "EAD"],
    ["Mentoria NutMed - Do Diploma à Carreira Clínica", "Mentoria NutMed", undefined],
    ["Mentoria NutMed (Do Diploma à Carreira Clínica)", "Mentoria NutMed", undefined],
    ["Projeto Trainee - Atendimento em Nutrição Clínica", "Projeto Trainee", "Presencial"],
    ["Projeto Trainee (Presencial)", "Projeto Trainee", "Presencial"],
    ["Atualização Periodização Nutricional do Atleta de Corrida", "Atualização Periodização Nutricional do Atleta de Corrida", undefined],
    ["Atualização Nutrição em Diabetes 360", "Atualização Nutrição em Diabetes 360", undefined],
    ["Atualização Nutrição em Diabetes 360º", "Atualização Nutrição em Diabetes 360", undefined],
    ["Simpósio Materno-Infantil", "Simpósio Materno-Infantil", undefined],
    ["Simpósio Materno-Infantil 2027", "Simpósio Materno-Infantil", undefined],
  ])("%s → %s (%s)", (event, product, modality) => {
    const route = routeForEvent(event);
    expect(route).toMatchObject({ product, pipelineName: "Funil NutMed", stageName: "NOVOS LEADS RD" });
    expect(route?.modality).toBe(modality);
  });

  it("continua mandando as pós para a pós certa", () => {
    expect(routeForEvent("Pós Nutrição Materno Infantil (EAD)")?.product).toBe("Pós Nutrição Materno Infantil");
    expect(routeForEvent("Pós Nutrição Clínica Ambulatorial e Hospitalar (Presencial)")?.product).toBe("Pós Nutrição Clínica Ambulatorial e Hospitalar");
  });
});
