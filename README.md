# NUTMED · RD Station → Kommo

Recebe conversões do RD Station Marketing e cria ou atualiza contatos e oportunidades na Kommo da NUTMED. Base copiada de `nextcard-rd-kommo` em 23/11/2026.

## Pendências (dados da NUTMED)

- [x] Subdomínio Kommo: `nutmed` (nutmed.kommo.com). [ ] Token de longa duração.
- [ ] Funil, etapa de entrada e responsável (`KOMMO_PIPELINE_NAME`, `KOMMO_ENTRY_STAGE_NAME`, `KOMMO_RESPONSIBLE_USER_ID`).
- [ ] Identificadores das conversões do RD → `src/config/products.ts`.
- [ ] Mapeamento de campos e tags por formulário.
- [ ] Repositório no GitHub e projeto na Vercel.

## Rotas

| Rota / `event_identifier` | Produto | Destino |
|---|---|---|
| `nutmed-geral` | NUTMED | Funil NutMed → NOVOS LEADS RD |
| `lp-pos-nutricao-de-precisao` | Pós Nutrição de Precisão (LP) | Funil NutMed → NOVOS LEADS RD |

Webhook padrão: `POST /api/webhooks/rd?secret=SEGREDO`.

Automação RD (**Enviar Leads para Integração**): `POST /api/webhooks/rd/<rota>/SEGREDO`, por exemplo `/api/webhooks/rd/nutmed-geral/SEGREDO`.

Motivo de perda (Kommo → app): `POST /api/webhooks/kommo/perda/SEGREDO` (usa `KOMMO_WEBHOOK_SECRET` ou, sem ela, `RD_WEBHOOK_SECRET`). Configure como webhook na etapa Fechado-perdido do Funil NutMed. O robô coloca a etiqueta `Motivo: <nome do motivo>` antes de mover o lead; o app grava o motivo de perda com esse nome, só se o lead estiver em perdido e ainda sem motivo. O app responde na hora e processa 5 s depois, então a etiqueta pode vir logo antes ou logo depois da mudança para perdido.

Parar robôs ao mudar de etapa (Kommo → app): `POST /api/webhooks/kommo/etapa/SEGREDO` (mesmo segredo). Configure como webhook da conta Kommo, evento "Etapa do lead alterada". Quando uma pessoa muda o lead de etapa no Funil NutMed, o app para os robôs RD 1, RD 2 e RD 3 das outras etapas (o da etapa nova continua). Quando o próprio robô move o lead, nada é parado. Mapa etapa → robô em `src/lib/stage-bots.ts`.

Retomar contato (robô de follow-up → app): `POST /api/webhooks/kommo/retomar/SEGREDO/30` (ou `/90`, `/180`). Use como "Enviar um webhook" no robô quando o lead escolher "Mais pra frente" e um prazo. O app cria uma tarefa "Retomar contato" no lead, para o vendedor responsável, às 9h (Brasília) daqui a 30/90/180 dias; se cair no sábado ou domingo, vai para segunda. O lead vem do corpo do webhook (`leads[...][0][id]`, `lead_id` ou `data.lead_id`) ou de `?lead_id=` na URL.

Primeira resposta em 2h (robô → app): `POST /api/webhooks/kommo/primeira-resposta/SEGREDO`. O robô "Primeira resposta 2h (Contato estabelecido)" entra quando o lead chega em CONTATO ESTABELECIDO, espera o expediente (seg–sex 9h–18h) e mais 2h, e chama esta rota. Se o responsável ainda é a Bárbara, o lead continua em Contato estabelecido e ela nunca mandou mensagem para o lead (eventos `outgoing_chat_message` com o usuário dela; mensagens do robô têm autor 0), o app passa lead, contato e tarefas abertas dela para o Fernando e deixa uma nota. Usuários em `PRIMEIRA_RESPOSTA_DE_USER_ID` / `PRIMEIRA_RESPOSTA_PARA_USER_ID` (padrão Bárbara → Fernando). Resposta pelo app do WhatsApp no celular não aparece como dela.

Saúde: `GET /api/health`.

## Comportamento

- Eventos não cadastrados são ignorados.
- O contato é localizado por telefone ou e-mail; telefones brasileiros são normalizados para `+55`.
- Uma oportunidade aberta do mesmo produto no mesmo funil é atualizada; sem ela, uma nova é criada na etapa de entrada.
- Funil, etapa e campos personalizados são localizados pelo nome; campos ausentes geram aviso sem bloquear o lead.
- UTMs e origem do RD vão para os campos `UTM_*`, `Origem RD`, `Evento RD` etc., quando existirem na Kommo.
- Novos leads são divididos por porcentagem entre vendedores (padrão desde 07/12/2026: Fernando 67%, Bárbara 33%; antes Darlene 43%, Fernando 43%, Bárbara 14%), procurados pelo nome na Kommo. Ajuste pela variável `KOMMO_DISTRIBUTION` (ex.: `Darlene:43,Fernando:43,Bárbara:14`). O mesmo contato sempre cai com a mesma pessoa; oportunidades já abertas mantêm o responsável.
- O campo `Curso` da Kommo recebe o nome do curso da rota (ex.: Pós Nutrição de Precisão).
- O campo "Você é" (oportunidade ou contato) é preenchido a partir da tag `perfil-<valor>` que a LP envia ao RD.
- Robô da Leadster: o curso e a modalidade saem do nome da conversão (ex.: `Pós Nutrição Clínica (EAD)`). As respostas vão para "Você é" (`cf_formacao_leadster`), "O que te faz buscar essa pós agora?" (`cf_motivacao_leadster`) e "Quando pretende começar?" (`cf_inicio_leadster`).
- Os logs não registram nome, e-mail, telefone nem valores dos campos.

## Implantação segura

1. Copie `.env.example` para `.env.local` (ou configure na Vercel). Nunca versione o token.
2. Publique com `KOMMO_SYNC_ENABLED=false`, envie uma conversão de teste de cada formulário e confira no log as chaves recebidas.
3. Ajuste o mapeamento e mude para `true`.

Comandos: `npm ci`, `npm test`, `npm run lint`, `npm run build`.
