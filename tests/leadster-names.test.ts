import { describe, expect, it } from "vitest";
import { routeForEvent } from "../src/config/products";

describe("conversões do Leadster", () => {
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
  ])("%s", (event, product, modality) => {
    expect(routeForEvent(event)).toMatchObject({ product, modality, tags: [product, modality] });
  });
});
