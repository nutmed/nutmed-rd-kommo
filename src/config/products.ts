export type Source = "Site" | "Leadster" | "Landing Page" | "Meta Ads" | "WhatsApp" | "RD Station";

export type Modality = "Presencial" | "EAD";

export type ProductRoute = {
  product: string;
  modality?: Modality;
  source: Source;
  pipelineName: string;
  stageName: string;
  tags: string[];
  responsibleUserId?: number;
};

// Confirmados: Funil NutMed → NOVOS LEADS RD. TODO NUTMED: responsável (opcional).
const pipelineName = process.env.KOMMO_PIPELINE_NAME || "Funil NutMed";
const stageName = process.env.KOMMO_ENTRY_STAGE_NAME || "NOVOS LEADS RD";
const responsibleUserId = positiveInteger(process.env.KOMMO_RESPONSIBLE_USER_ID || "");

// TODO NUTMED: cadastrar aqui os identificadores reais das conversões do RD.
// A chave é o event_identifier do RD ou o nome da rota usado em
// /api/webhooks/rd/<rota>/<segredo> nas automações.
// LP de curso: o nome do curso vira o campo Curso e a única tag (sem tags RD/LP, pedido do Rodrigo).
// A modalidade (Presencial/EAD) entra como segunda tag e no campo "Modalidade", quando existir.
function lpRoute(product: string, modality?: Modality): ProductRoute {
  return {
    product,
    ...(modality ? { modality } : {}),
    source: "Landing Page",
    pipelineName,
    stageName,
    tags: modality ? [product, modality] : [product],
  };
}

// Cursos reconhecidos pelo nome da conversão, mesmo que o RD use outro texto
// (ex.: "pos-nutricao-esportiva-ead", "Pós Nutrição Esportiva - Presencial").
const courseKeywords: Array<{ product: string; words: string[] }> = [
  { product: "Pós Nutrição de Precisão Funcional e Fitoterapia", words: ["precisao", "fitoterapia"] },
  { product: "Pós Nutrição Clínica Ambulatorial e Hospitalar", words: ["clinica", "ambulatorial", "hospitalar"] },
  { product: "Pós Nutrição Esportiva", words: ["esportiva"] },
  { product: "Pós Nutrição Materno Infantil", words: ["materno"] },
  { product: "Pós Nutrição em Oncologia", words: ["oncologia"] },
];

export function modalityFromText(text: string): Modality | undefined {
  const words = normalize(text).split(" ");
  if (words.includes("presencial")) return "Presencial";
  if (words.includes("ead") || words.includes("online") || words.includes("distancia")) return "EAD";
  return undefined;
}

function courseFromText(text: string): string | undefined {
  const words = normalize(text).split(" ");
  const matches = courseKeywords.filter((course) => course.words.some((word) => words.includes(word)));
  return matches.length === 1 ? matches[0].product : undefined;
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, " ").trim().toLowerCase();
}

export const productRoutes: Record<string, ProductRoute> = {
  "nutmed-geral": {
    product: "NUTMED",
    source: "RD Station",
    pipelineName,
    stageName,
    tags: ["RD", "NUTMED"],
  },
  // Rotas usadas na URL do webhook das automações do RD (/api/webhooks/rd/<rota>/<segredo>).
  "lp-pos-nutricao-de-precisao": lpRoute("Pós Nutrição de Precisão Funcional e Fitoterapia"),
  "lp-pos-nutricao-clinica": lpRoute("Pós Nutrição Clínica Ambulatorial e Hospitalar"),
  "lp-pos-nutricao-esportiva": lpRoute("Pós Nutrição Esportiva"),
  "lp-pos-nutricao-materno-infantil": lpRoute("Pós Nutrição Materno Infantil"),
  "lp-pos-nutricao-oncologia": lpRoute("Pós Nutrição em Oncologia"),
  // Mesmos cursos pelo identificador da conversão no RD (webhook padrão de conversão).
  "Pós Nutrição de Precisão Funcional e Fitoterapia": lpRoute("Pós Nutrição de Precisão Funcional e Fitoterapia"),
  "Pós Nutrição Clínica Ambulatorial e Hospitalar": lpRoute("Pós Nutrição Clínica Ambulatorial e Hospitalar"),
  "Pós Nutrição Esportiva": lpRoute("Pós Nutrição Esportiva"),
  "Pós Nutrição Materno Infantil": lpRoute("Pós Nutrição Materno Infantil"),
  "Pós Nutrição em Oncologia": lpRoute("Pós Nutrição em Oncologia"),
};

export function routeForEvent(eventIdentifier: string): ProductRoute | undefined {
  const route = productRoutes[eventIdentifier.trim()] ?? lpRouteFromText(eventIdentifier);
  if (!route) return undefined;
  return { ...route, responsibleUserId: route.responsibleUserId ?? responsibleUserId };
}

// Conversões das LPs por modalidade (e qualquer nome que cite o curso): o curso
// sai das palavras-chave e a modalidade de "presencial" ou "ead" no nome.
function lpRouteFromText(eventIdentifier: string): ProductRoute | undefined {
  const product = courseFromText(eventIdentifier);
  if (!product) return undefined;
  const modality = modalityFromText(eventIdentifier);
  return lpRoute(product, modality);
}

function positiveInteger(value: string): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}
