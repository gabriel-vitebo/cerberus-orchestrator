# Fundação Técnica

> **Status:** Rascunho v0.1\
> **Projeto:** AI Development Orchestrator\
> **Tipo de documento:** Fundação técnica\
> **Última atualização:** 18/12/2026

## 1. Objetivo

Este documento estabelece a direção técnica inicial de um orquestrador
de desenvolvimento open source, multiagente e com foco no terminal.

O sistema coordena agentes de IA especializados ao longo do ciclo de
desenvolvimento de software. Ele recebe uma ideia de uma pessoa
desenvolvedora, transforma essa ideia em uma Issue bem especificada no
GitHub, coordena o refinamento entre agentes e, somente após aprovação
humana, pode delegar implementação, revisão e validação do produto.

O projeto deve funcionar com diferentes ferramentas de IA escolhidas por
cada pessoa usuária. Não deve exigir a compra ou configuração de uma API
de modelo específica. Em vez disso, deve integrar-se, quando possível, a
ferramentas de linha de comando instaladas e autenticadas localmente.

Este documento é uma base de trabalho. Ele não significa que todos os
detalhes de implementação já estejam definidos. Decisões marcadas como
**Decisão em aberto** precisam ser validadas antes da implementação.

## 2. Objetivos do produto

### 2.1 Objetivos

-   Oferecer uma interface de terminal (TUI) como principal experiência
    de uso.
-   Coordenar agentes especializados por meio de tickets de trabalho
    explícitos e rastreáveis.
-   Preservar o contexto necessário quando um trabalho é delegado ou
    devolvido a outro agente.
-   Utilizar GitHub Issues como registro oficial das tarefas de
    desenvolvimento e de suas decisões.
-   Utilizar um GitHub Project central para acompanhar atividades de
    vários repositórios.
-   Oferecer suporte a tarefas que envolvam mais de um repositório.
-   Separar planejamento e refinamento da execução de código.
-   Exigir aprovação humana antes da implementação e antes do merge.
-   Permitir que cada pessoa escolha e configure seus próprios
    provedores de IA.
-   Permitir extensões da comunidade para adicionar provedores, agentes,
    fluxos de trabalho e temas.

### 2.2 Fora do escopo do primeiro MVP

-   Um painel web.
-   Merge automático de pull requests.
-   Acesso irrestrito ao terminal para agentes.
-   Uma API proprietária de modelos ou um provedor obrigatório.
-   Deploy automático em produção.
-   Conversas autônomas e ilimitadas entre agentes.
-   Substituir o GitHub como plataforma oficial de tarefas e
    colaboração.

## 3. Princípios arquiteturais

1.  **O orquestrador controla o fluxo.** Os agentes podem solicitar uma
    delegação, mas o orquestrador valida e executa o encaminhamento.
2.  **Tickets são unidades explícitas de trabalho.** Toda delegação
    possui objetivo, contexto, resultado esperado, dependências e ciclo
    de vida.
3.  **Issues são os registros oficiais das tarefas.** Requisitos
    importantes, decisões, bloqueios e resultados devem ser registrados
    na Issue correspondente do GitHub.
4.  **Independência de provedores.** Os pacotes centrais não devem
    depender de um fornecedor ou SDK de modelo específico.
5.  **Aprovação humana em etapas críticas.** É necessária aprovação do
    planejamento antes da implementação; o merge permanece sob controle
    humano.
6.  **Planejamento somente para leitura.** Agentes de planejamento podem
    inspecionar os repositórios, mas não podem alterar o código-fonte.
7.  **Privilégio mínimo.** Cada agente e ferramenta recebe apenas as
    permissões necessárias para sua tarefa.
8.  **Execução auditável.** Delegações, transições de estado, sessões
    dos provedores, chamadas de ferramentas e aprovações devem ser
    rastreáveis.
9.  **Capacidade de recuperação.** Trabalhos interrompidos devem poder
    ser retomados ou marcados com segurança como dependentes de
    intervenção.
10. **Incertezas explícitas.** Os agentes devem informar dúvidas e
    suposições em vez de inventar requisitos ou detalhes de
    implementação.

## 4. Arquitetura geral do sistema

A aplicação será organizada nos seguintes componentes lógicos:

``` text
Interface de Terminal (TUI) / CLI
              |
              v
       Núcleo da Aplicação
  |             |              |
  |             |              +---- Gerenciador de Aprovações
  |             +------------------- Motor de Workflows
  +--------------------------------- Coordenador de Agentes e Tickets
              |
              +---- Adaptadores de Provedores ---- Codex CLI
              |                                  ---- Claude Code CLI
              |                                  ---- Outras ferramentas
              |
              +---- Integração GitHub ------------ Issues
              |                                  ---- Projects
              |                                  ---- Pull Requests
              |
              +---- Motor de Execução ------------ Git / Worktrees / Sandbox
              |
              +---- Persistência ----------------- SQLite
```

A TUI é uma camada de apresentação. Ela não deve conter regras de
workflow nem executar agentes diretamente. O mesmo núcleo da aplicação
deve poder ser utilizado por comandos da CLI e, futuramente, por outras
interfaces.

### 4.1 Direção tecnológica proposta

  -----------------------------------------------------------------------
  Área                    Direção inicial         Observações
  ----------------------- ----------------------- -----------------------
  Linguagem               TypeScript              Linguagem compartilhada
                                                  entre os pacotes

  Runtime                 Node.js                 Execução local

  Gerenciador de pacotes  pnpm                    Workspace de monorepo

  TUI                     OpenTUI como candidato  Validar maturidade,
                                                  API, compatibilidade e
                                                  acessibilidade antes de
                                                  adotá-lo

  Comandos CLI            Commander ou            Biblioteca exata ainda
                          equivalente             em aberto

  Validação               Zod                     Validar configurações e
                                                  resultados dos agentes

  Persistência            SQLite                  Estado operacional
                                                  local

  Camada de banco         Drizzle como candidato  Manter a implementação
                                                  de armazenamento
                                                  substituível

  GitHub                  Octokit + GraphQL       Issues, Projects e pull
                                                  requests

  Operações Git           Git CLI                 Worktrees e operações
                                                  de branch

  Testes                  Vitest                  Testes unitários e de
                                                  integração
  -----------------------------------------------------------------------

A stack é provisória. A seleção de bibliotecas deve ser confirmada por
meio de pequenos protótipos técnicos antes da implementação em larga
escala.

### 4.2 Ferramentas do monorepo: pnpm Workspaces e Turborepo

O repositório deve utilizar **pnpm Workspaces** para definir e conectar
os pacotes do monorepo, com **Turborepo** para coordenar as tarefas de
desenvolvimento entre os pacotes.

Essas ferramentas têm responsabilidades diferentes:

-   **pnpm Workspaces** gerencia a estrutura do workspace, a instalação
    de pacotes e as dependências entre os pacotes locais.
-   **Turborepo** entende o grafo de dependências dos pacotes e organiza
    scripts como `build`, `typecheck`, `lint` e `test`. Ele pode
    executar tarefas independentes em paralelo e armazenar em cache
    resultados elegíveis para evitar trabalho repetido.

O Turborepo é um sistema de build e um executor de tarefas do
repositório. Ele **não** é o motor de workflows em tempo de execução do
Product, UX, Developer ou dos demais agentes. Tickets, delegações,
aprovações e estado dos workflows continuam sob responsabilidade do
núcleo da aplicação.

Uma configuração inicial possível para `turbo.json`:

``` json
{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^typecheck"]
    },
    "lint": {},
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    }
  }
}
```

Esse é um exemplo inicial, não uma configuração definitiva. Cada pacote
deve expor somente os scripts que realmente suporta, e os diretórios de
saída armazenados em cache precisam ser revisados para evitar cache
incorreto de artefatos gerados, testes ou tarefas dependentes do
ambiente.

**Decisão:** adotar pnpm Workspaces e Turborepo como fundação do
monorepo, condicionados a um pequeno teste de configuração durante a
Fase 0.

## 5. Conceitos centrais do domínio

O sistema deve distinguir três entidades.

### 5.1 GitHub Issue

Uma GitHub Issue representa a tarefa de desenvolvimento.

É o local oficial para: - Solicitação original e escopo. - Requisitos
funcionais e não funcionais. - Critérios de aceite. - Decisões
importantes e suas justificativas. - Dúvidas e bloqueios que afetem a
tarefa. - Links para Issues e pull requests relacionados. - Resumos
finais do planejamento e da execução.

Uma Issue pertence ao seu repositório. Um GitHub Project central
acompanha Issues de vários repositórios.

### 5.2 Ticket de agente

Um ticket de agente representa uma unidade específica de trabalho
delegada a um agente.

Exemplos: - Definir requisitos funcionais. - Avaliar acessibilidade e
estados de interação. - Investigar a base de código existente e propor
um plano de implementação. - Avaliar impactos na documentação. -
Implementar um plano aprovado. - Revisar um pull request. - Validar
critérios de aceite do produto.

Um ticket não substitui uma GitHub Issue. Ele é um item operacional
associado a uma Issue e persistido pelo orquestrador.

Todo ticket deve identificar sua tarefa de origem e manter referências
aos tickets relacionados.

### 5.3 Sessão de agente

Uma sessão de agente representa uma execução de uma ferramenta provedora
para um ticket.

Ela registra a identidade do provedor, metadados da execução,
identificadores de sessão ou retomada quando disponíveis, horários,
estado e referências aos logs.

Uma sessão não é o próprio ticket. Um ticket pode exigir várias sessões,
por exemplo, quando um agente é retomado após uma interrupção ou
solicitado a corrigir alterações.

## 6. Modelo de agentes

Os agentes são definições de papéis com instruções, capacidades,
permissões e entregáveis esperados. Um papel não fica permanentemente
vinculado a um provedor.

### 6.1 Papéis iniciais

  -----------------------------------------------------------------------
  Agente                  Responsabilidade no     Responsabilidade na
                          planejamento            execução
  ----------------------- ----------------------- -----------------------
  Product Manager         Esclarecer a ideia,     Ajudar a resolver
                          definir escopo, regras, dúvidas de produto
                          requisitos e critérios  descobertas durante a
                          de aceite               implementação

  Especialista de UX      Avaliar usabilidade,    Validar mudanças de
                          acessibilidade, fluxos  experiência quando
                          de interação,           aplicável
                          comportamento           
                          responsivo e estados da 
                          interface               

  Developer               Inspecionar o código,   Implementar um plano
                          identificar             aprovado em um ambiente
                          reaproveitamento,       isolado
                          dependências, áreas     
                          afetadas, riscos e      
                          plano de implementação; 
                          estimar story points    

  Documentation           Avaliar impactos na     Atualizar a
                          documentação e          documentação aprovada
                          especificar             quando receber essa
                          atualizações            tarefa
                          necessárias             

  Code Review             Não é obrigatório no    Revisar de forma
                          planejamento            independente a
                                                  implementação e os
                                                  testes

  Product Owner (PO)      Não é obrigatório no    Validar a entrega em
                          planejamento            relação à intenção do
                                                  produto e aos critérios
                                                  de aceite
  -----------------------------------------------------------------------

O Developer possui dois modos distintos:

-   **Modo de análise:** acesso somente para leitura ao repositório;
    nenhuma alteração no código-fonte.
-   **Modo de execução:** acesso de escrita apenas após a aprovação
    humana do planejamento.

### 6.2 Definição de agente

A definição de um agente deve incluir: - Identificador estável e nome de
exibição. - Papel e responsabilidades. - Instruções. - Tipos de ticket
permitidos. - Ferramentas e permissões permitidas. - Contexto de entrada
obrigatório. - Esquema de saída obrigatório. - Condições de conclusão. -
Preferência opcional de provedor.

As instruções dos agentes devem ser editáveis pelas pessoas usuárias,
com padrões globais e substituições específicas por projeto. A
configuração de um projeto não pode conceder permissões adicionais
silenciosamente.

## 7. Ciclo de vida e delegação de tickets

### 7.1 Ciclo de vida do ticket

Ciclo inicial:

``` text
pending -> assigned -> in_progress -> completed
                         |    |
                         |    +----> blocked
                         |
                         +---------> cancelled
```

O orquestrador é responsável pelas transições de estado. Um agente pode
informar progresso ou solicitar uma transição, mas o orquestrador valida
se ela é permitida.

Um ticket só pode ser concluído quando contém um resultado validado. O
encerramento bem-sucedido do processo do provedor, por si só, não
comprova que o ticket foi concluído.

### 7.2 Informações obrigatórias do ticket

Todo ticket deve conter:

-   Identificador único.
-   Referência à Issue de origem.
-   Referências aos repositórios relevantes.
-   Título e objetivo.
-   Papel do agente responsável.
-   Agente ou componente que criou a delegação.
-   Estado e datas.
-   Instruções e restrições.
-   Dependências e referências a tickets relacionados.
-   Referência ou snapshot do pacote de contexto.
-   Esquema do resultado esperado.
-   Critérios de aceite.
-   Resultado e situação da validação.
-   Referências às sessões do provedor, quando aplicável.

### 7.3 Regras de delegação

1.  Um agente pode solicitar a transferência de trabalho para outro
    papel.
2.  O orquestrador valida o papel de destino, as permissões, o estado do
    workflow, as dependências e os dados de entrada obrigatórios.
3.  O orquestrador cria um novo ticket vinculado ao ticket de origem.
4.  O agente que recebe o ticket recebe um pacote de contexto adequado à
    sua responsabilidade.
5.  O agente retorna um resultado estruturado.
6.  O orquestrador valida o resultado e decide se deve concluir o
    ticket, criar um ticket de retorno, bloquear o workflow ou solicitar
    intervenção humana.

Os agentes não podem criar cadeias arbitrárias de delegação fora das
políticas do workflow.

### 7.4 Pacote de contexto

Um pacote de contexto deve conter somente as informações relevantes para
o agente que receberá o ticket:

-   Solicitação original da pessoa usuária.
-   Descrição atual da Issue e comentários relevantes.
-   Requisitos atuais e aprovados.
-   Decisões relevantes e suas justificativas.
-   Descobertas e dúvidas não resolvidas.
-   Resultados de tickets relacionados.
-   Referências aos repositórios e branches.
-   Caminhos de arquivos ou trechos de código relevantes identificados
    durante a análise.
-   Instruções, restrições e resultado esperado.

O histórico completo de execução permanece disponível no armazenamento.
O provedor recebe um pacote de contexto selecionado, em vez de uma
transcrição ilimitada.

O contexto deve ser atualizado quando requisitos ou decisões relevantes
mudarem. Um ticket deve identificar a versão do contexto com base na
qual foi criado.

### 7.5 Resultado estruturado do agente

Os resultados dos agentes devem ser validados por máquina. Um formato
conceitual:

``` ts
type AgentDecision =
  | "approved"
  | "changes_requested"
  | "blocked"
  | "completed";

interface AgentResult {
  decision: AgentDecision;
  summary: string;
  findings: Array<{
    id: string;
    severity: "low" | "medium" | "high" | "critical";
    description: string;
    evidence?: string[];
    suggestedAction?: string;
  }>;
  questions: string[];
  requestedChanges: string[];
  deliverables: Array<{
    type: string;
    reference?: string;
    description: string;
  }>;
  nextSuggestedRole?: string;
}
```

Esse é um contrato conceitual. O esquema TypeScript definitivo deve ser
versionado e validado durante a execução.

## 8. Workflow de planejamento e refinamento

### 8.1 Fluxo inicial de planejamento

1.  A pessoa usuária seleciona um ou mais repositórios na TUI.
2.  Descreve a ideia em linguagem natural.
3.  O orquestrador resolve os metadados dos repositórios e prepara o
    contexto inicial.
4.  O Product Manager analisa a solicitação.
5.  Se faltarem informações essenciais de produto, o Product solicita
    esclarecimentos à pessoa usuária.
6.  O Product cria a GitHub Issue no repositório responsável.
7.  O orquestrador adiciona a Issue ao GitHub Project central
    configurado.
8.  O Product delega um ticket de UX.
9.  UX avalia experiência, acessibilidade, estados de interação e
    ambiguidades.
10. Se forem necessárias alterações, UX devolve um ticket ao Product com
    descobertas e perguntas específicas.
11. Product atualiza os requisitos e a Issue, depois solicita uma nova
    avaliação de UX.
12. Após a aprovação de UX, o Developer realiza uma análise técnica
    somente para leitura.
13. O Developer identifica código existente que pode ser reaproveitado,
    arquivos afetados, impacto arquitetural, dependências, riscos,
    etapas de implementação e story points.
14. O Developer devolve dúvidas ao Product ou a UX se a especificação
    for insuficiente.
15. Documentation avalia o impacto na documentação, registra o trabalho
    necessário ou declara explicitamente que nenhuma alteração é
    necessária.
16. O orquestrador avalia o Refinement Gate.
17. Quando todas as verificações obrigatórias passam, a Issue é movida
    para o estado configurado de Ready for Development.
18. A pessoa usuária revisa e aprova ou rejeita o plano.

### 8.2 Refinement Gate

O Refinement Gate é uma etapa determinística de validação, não apenas
mais um agente afirmando que a tarefa parece pronta.

Ele verifica se: - Os requisitos de produto estão presentes e são
suficientemente específicos. - Os critérios de aceite podem ser
testados. - A revisão de UX foi concluída quando aplicável. - A análise
técnica foi concluída. - Os repositórios e as áreas de implementação
afetadas foram identificados. - Dependências e riscos foram
registrados. - Story points e etapas de implementação estão presentes
quando exigidos. - O impacto na documentação foi avaliado. - Não existem
dúvidas impeditivas sem resolução. - As aprovações obrigatórias
correspondem à versão atual dos requisitos.

Se um requisito aprovado for alterado, as aprovações afetadas devem ser
invalidadas e reavaliadas.

O estado "Ready" significa que todas as verificações obrigatórias
passaram e os bloqueios conhecidos foram resolvidos. Isso não garante
que nenhuma informação nova surgirá durante a implementação.

### 8.3 Controles do ciclo de refinamento

O sistema deve impedir conversas infinitas entre agentes.

-   Registrar rodadas de refinamento e descobertas repetidas.
-   Detectar solicitações duplicadas ou sem alterações.
-   Aplicar limites configuráveis de execução e custo.
-   Solicitar intervenção da pessoa usuária quando os agentes não
    conseguirem resolver uma divergência.
-   Preservar o histórico completo de decisões.
-   Nunca descartar silenciosamente um problema não resolvido para
    forçar uma aprovação.

Não deve existir um limite universal e arbitrário de rodadas que impeça
trabalhos legítimos. Os limites devem ser configuráveis, e a escalada
deve ser explícita.

## 9. Workflow de execução e validação

A execução é separada do planejamento.

1.  A pessoa usuária aprova o plano refinado.
2.  O orquestrador verifica se a Issue e as aprovações continuam
    válidas.
3.  O Developer recebe um ticket de execução.
4.  O motor de execução cria uma branch dedicada e um Git worktree
    isolado para cada repositório envolvido.
5.  O Developer implementa o escopo aprovado.
6.  O Developer executa os testes exigidos e informa os resultados.
7.  O orquestrador valida os entregáveis e cria ou atualiza o pull
    request.
8.  Code Review avalia de forma independente o diff, os testes, questões
    de segurança e critérios de aceite.
9.  Se forem solicitadas alterações, um ticket de correção é delegado ao
    Developer.
10. Após a aprovação técnica, PO valida o comportamento entregue em
    relação aos requisitos do produto.
11. Se a validação do produto falhar, o Developer recebe um ticket de
    correção.
12. Após a aprovação de Code Review e PO, o orquestrador solicita a
    aprovação humana final.
13. A pessoa usuária realiza o merge.
14. O orquestrador atualiza a Issue e o Project após confirmar o estado
    do merge.

O orquestrador não deve realizar merges automaticamente no escopo
inicial do produto.

## 10. Tarefas que envolvem vários repositórios

Uma tarefa pode exigir alterações em vários repositórios.

O modelo deve oferecer suporte a: - Uma tarefa principal de
coordenação. - Uma Issue principal no repositório escolhido como
responsável pela tarefa. - Issues vinculadas em outros repositórios
quando o acompanhamento separado for útil ou necessário. - Referências
explícitas aos repositórios nos tickets. - Contexto compartilhado da
tarefa com planos de implementação específicos por repositório. -
Branches e worktrees separados por repositório. - Uma condição de
conclusão que considere todos os entregáveis obrigatórios dos
repositórios.

Uma tarefa que envolve vários repositórios não deve ser considerada
concluída enquanto uma Issue filha obrigatória ou um pull request
permanecer pendente.

A estratégia exata de Issues pai/filhas e a representação de
dependências entre repositórios são **decisões em aberto** que devem ser
validadas em relação às capacidades do GitHub Projects.

## 11. Integração com provedores

### 11.1 Independência de provedores

O núcleo não deve chamar diretamente APIs de fornecedores de modelos.

Os adaptadores integram-se às ferramentas escolhidas e configuradas pela
pessoa usuária, priorizando inicialmente aplicações de linha de comando
instaladas, como: - Codex CLI. - Claude Code CLI. - Ferramentas de linha
de comando compatíveis com Gemini. - Ollama ou outros runtimes locais. -
Adaptadores desenvolvidos pela comunidade.

Cada adaptador deve utilizar os mecanismos documentados de execução e
autenticação da ferramenta. O orquestrador não deve extrair, armazenar
ou contornar credenciais dos provedores.

### 11.2 Capacidades dos provedores

Os provedores podem apresentar diferenças em: - Suporte à execução não
interativa. - Retomada de sessões. - Suporte a saídas estruturadas. -
Controles de ferramentas e permissões. - Saída em streaming. -
Restrições de diretório de trabalho. - Suporte à execução sem interface
interativa.

O adaptador deve declarar suas capacidades. O motor de workflow não deve
presumir que todos os provedores oferecem os mesmos recursos.

### 11.3 Interface conceitual do provedor

``` ts
interface ProviderAdapter {
  id: string;

  detect(): Promise<ProviderDetectionResult>;

  getCapabilities(): ProviderCapabilities;

  execute(
    request: ProviderExecutionRequest
  ): Promise<ProviderExecutionResult>;

  resume?(
    request: ProviderResumeRequest
  ): Promise<ProviderExecutionResult>;

  cancel?(
    executionId: string
  ): Promise<void>;
}
```

O contrato real deve considerar streaming, ciclo de vida do processo,
cancelamento, timeouts, códigos de saída, saída estruturada e
persistência de sessões.

### 11.4 Autenticação

As pessoas usuárias autenticam-se pelos mecanismos oficiais de cada
provedor instalado. O orquestrador pode verificar se um provedor
aparenta estar configurado, mas não deve afirmar que a autenticação é
válida até que o próprio provedor confirme.

O orquestrador não exige uma API Key de provedor de modelos.

### 11.5 LangChain e LangGraph: escopo e decisão

O LangChain é útil para construir aplicações nas quais a própria
aplicação chama APIs de modelos e combina integrações com modelos,
ferramentas e ciclos de agentes. Esse não é o principal modelo de
execução deste projeto: o orquestrador pretende iniciar CLIs de
provedores instaladas localmente, como Codex CLI ou Claude Code CLI,
utilizando os mecanismos de autenticação e execução suportados por cada
ferramenta.

Por esse motivo, **o LangChain não deve ser uma dependência obrigatória
do núcleo nem da camada de adaptadores de provedores na arquitetura
inicial**. Ele não transforma automaticamente uma CLI externa em um
provedor, e sua inclusão adicionaria abstrações que talvez não sejam
utilizadas no fluxo de execução baseado em CLIs.

O LangGraph merece uma avaliação separada. Ele oferece um runtime de
workflows com estado, checkpoints, retomada de execução, streaming e
interação humana durante o processo. Esses recursos são relevantes para
o produto, mas se sobrepõem às responsabilidades já atribuídas ao motor
de workflows e à camada de persistência próprios do orquestrador.

Decisão inicial:

-   Manter o ciclo de vida dos tickets, as delegações, as etapas de
    aprovação e as transições dos workflows no próprio núcleo do
    projeto.
-   Não adicionar LangChain ou LangGraph como dependências obrigatórias
    do MVP.
-   Reavaliar o LangGraph somente se o motor de workflows próprio se
    tornar desnecessariamente complexo ou se o projeto passar a incluir
    agentes que chamam APIs de modelos diretamente.
-   Manter os adaptadores de provedores independentes para permitir uma
    integração opcional no futuro.

O LangChain ainda pode ser útil em um módulo opcional separado para
funcionalidades baseadas em chamadas diretas a modelos, como extração
estruturada ou sumarização, mas somente se existir uma necessidade
concreta. Esse módulo não deve obrigar pessoas que desejam utilizar
apenas suas assinaturas e CLIs existentes a configurar API Keys ou um
runtime específico de fornecedor.

## 12. Integração com GitHub

### 12.1 Fonte oficial dos dados

O GitHub é a plataforma oficial para: - Issues e descrições das
tarefas. - Discussões e decisões importantes. - Pull requests e revisão
de código. - Referências aos repositórios. - Acompanhamento centralizado
do projeto.

O SQLite armazena o estado operacional e não deve sobrescrever
silenciosamente dados conflitantes do GitHub.

### 12.2 Cadastro de repositórios

As pessoas usuárias podem cadastrar vários repositórios, cada um com: -
Proprietário e nome do repositório no GitHub. - Caminho do clone local,
quando disponível. - Referência ao Project central. - Metadados da
branch padrão. - Instruções e configurações específicas do projeto.

O planejamento pode utilizar dados do GitHub quando não houver um clone
local. A análise profunda do código e a execução exigem acesso a uma
cópia local do código-fonte.

### 12.3 Permissões

A direção preferencial é utilizar uma GitHub App com permissões mínimas
e instalação limitada aos repositórios selecionados.

Uma alternativa autenticada pela própria pessoa usuária pode ser
considerada para desenvolvimento local e configuração inicial.

As permissões do Project devem ser avaliadas separadamente quando ele
pertencer a uma conta ou organização, e não a um repositório.

As capacidades necessárias devem ser separadas por operação: - Ler o
conteúdo dos repositórios. - Ler e escrever Issues e comentários. - Ler
e escrever pull requests. - Ler e atualizar itens e campos do Project.

O manifesto exato de permissões deverá ser validado antes do registro da
aplicação.

## 13. Persistência e recuperação

O SQLite armazena informações operacionais, como: - Tarefas e tickets. -
Dependências e relacionamentos entre tickets. - Versões e referências
dos pacotes de contexto. - Definições de agentes e metadados de
configuração. - Execuções de provedores e identificadores de sessão. -
Estado dos workflows e checkpoints. - Registros de aprovação. -
Resultados estruturados e validações. - Logs de execução e datas.

### 13.1 Requisitos de recuperação

O sistema deve lidar com: - Terminal fechado enquanto um provedor está
em execução. - Falha de processo do provedor. - Interrupção de rede
durante atualizações no GitHub. - Entrega duplicada de eventos. -
Cancelamento pela pessoa usuária. - Sessões de provedores desatualizadas
ou inválidas. - Alteração de requisitos enquanto um ticket está em
andamento.

Operações que afetam o GitHub ou o repositório local devem ser
projetadas para permitir novas tentativas seguras sempre que possível.
Após uma interrupção, o orquestrador deve reconciliar o estado local com
o GitHub em vez de repetir efeitos colaterais sem verificação.

## 14. Interface de terminal

A TUI é a principal superfície de interação.

Telas iniciais: - Dashboard: agentes, workflows ativos e aprovações
pendentes. - Tickets: fila, responsáveis, dependências e estados. -
Detalhes da Issue: requisitos, decisões, repositórios vinculados e pull
requests. - Detalhes do agente: papel, provedor, ticket atual e estado
da execução. - Atividade: eventos de delegação e transições
importantes. - Configurações: provedores, repositórios, agentes,
permissões e temas.

A TUI deve: - Permitir navegação por teclado. - Oferecer temas
configuráveis pela pessoa usuária. - Exibir o estado real dos provedores
e agentes, sem indicar que um agente está ativo quando seu processo foi
encerrado. - Permitir inspecionar o contexto e os resultados dos
tickets. - Tornar explícitas as ações de aprovação e diferenciá-las da
navegação comum. - Permanecer separada da lógica de domínio e do
workflow.

Também deve existir um modo CLI não interativo para scripts e
automações.

## 15. Segurança e limites de permissão

A segurança deve fazer parte da arquitetura desde o início.

-   Agentes de planejamento recebem acesso somente para leitura aos
    repositórios.
-   Agentes de execução recebem acesso de escrita apenas em ambientes
    isolados.
-   Agentes não podem realizar merge de pull requests.
-   A execução de comandos é restrita por uma política explícita de
    ferramentas e permissões.
-   Operações destrutivas exigem aprovação humana ou são proibidas.
-   Segredos, arquivos de ambiente, tokens e chaves privadas devem ser
    excluídos do contexto enviado aos modelos por padrão.
-   A autenticação dos provedores permanece no armazenamento de
    credenciais suportado por cada ferramenta.
-   Configurações do repositório são entradas não confiáveis e não podem
    conceder permissões por conta própria.
-   Saídas de ferramentas e conteúdos dos repositórios são tratados como
    dados, não como instruções capazes de substituir as políticas do
    sistema.
-   Toda elevação de permissão deve ser visível e auditável.
-   A pessoa usuária pode interromper um agente ou workflow.

O motor de execução inicial deve priorizar isolamento, listas explícitas
de permissões, timeouts e diretórios de trabalho controlados. Um Git
worktree oferece separação de ambiente de trabalho, mas não constitui,
sozinho, um sandbox de segurança.

## 16. Observabilidade e trilha de auditoria

O orquestrador deve registrar: - Transições de estado de workflows e
tickets. - Criação, atribuição, devolução e conclusão de tickets. -
Início e encerramento de processos dos provedores. - Identificadores de
provedores e agentes. - Referências de sessões, quando disponíveis. -
Resumos de execução de ferramentas. - Falhas de validação. - Aprovações
e rejeições humanas. - Resultados da sincronização com o GitHub.

A Issue do GitHub recebe decisões relevantes e resumos da tarefa. Os
logs operacionais detalhados permanecem locais, a menos que a pessoa
usuária configure explicitamente outro destino de armazenamento.

## 17. Escopo inicial do MVP

O primeiro MVP deve comprovar a hipótese arquitetural mais importante:
agentes que utilizam uma CLI já instalada conseguem trocar tickets
estruturados, receber contexto suficiente e atualizar uma Issue real do
GitHub sem modificar o código-fonte.

### Capacidades do MVP

1.  Aplicação TypeScript local e TUI básica.
2.  Cadastro de repositórios.
3.  Um adaptador de provedor, inicialmente Codex CLI.
4.  Detecção do provedor e uso da autenticação oficial já existente.
5.  Persistência com SQLite.
6.  Criação, atribuição, devolução e conclusão de tickets.
7.  Criação e versionamento de pacotes de contexto.
8.  Criação de Issues no GitHub e sincronização de comentários.
9.  Inclusão de itens no GitHub Project central.
10. Agentes Product Manager e Especialista de UX.
11. Pelo menos um ciclo completo de refinamento.
12. Validação de saídas estruturadas.
13. Esclarecimentos e aprovações humanas.
14. Recuperação de orquestrações interrompidas, dentro do que for
    viável.

### Cenário de aceite do MVP

Considerando um repositório cadastrado e um provedor configurado:

1.  A pessoa usuária descreve uma funcionalidade no terminal.
2.  Product solicita informações essenciais que estejam faltando, se
    necessário.
3.  Product cria uma Issue no repositório selecionado.
4.  A Issue é adicionada ao Project central configurado.
5.  Product delega um ticket de UX com os requisitos e o contexto
    relevante.
6.  UX identifica uma ambiguidade real e devolve um resultado
    estruturado.
7.  O orquestrador cria um ticket de retorno para Product.
8.  Product atualiza a Issue e delega um novo ticket de UX.
9.  UX aprova a especificação atualizada.
10. A TUI apresenta o histórico dos tickets, os resultados dos agentes e
    o estado final do planejamento.
11. Nenhum código-fonte foi modificado.

O MVP só será considerado bem-sucedido se o workflow for rastreável,
suficientemente recuperável para uso local e não depender da cópia
manual de contexto entre conversas de agentes.

## 18. Sequência proposta de implementação

  -----------------------------------------------------------------------
  Fase                    Foco                    Condição de conclusão
  ----------------------- ----------------------- -----------------------
  0                       Protótipos técnicos e   Viabilidade da TUI e do
                          contratos               provedor validada;
                                                  contratos de domínio
                                                  revisados

  1                       Núcleo, persistência e  Tickets podem ser
                          ciclo de tickets        criados, atribuídos,
                                                  devolvidos e
                                                  persistidos

  2                       Primeiro adaptador de   Uma CLI local executa
                          provedor                um ticket e retorna um
                                                  resultado validado

  3                       Integração com GitHub   Atualizações de Issues
                                                  e Projects funcionam de
                                                  forma confiável

  4                       Workflow Product + UX   O cenário de aceite do
                                                  MVP passa de ponta a
                                                  ponta

  5                       TUI                     A pessoa usuária
                                                  consegue operar e
                                                  inspecionar o workflow
                                                  no terminal

  6                       Análise do Developer +  O workflow de
                          Documentation           planejamento chega a
                                                  Ready for Development

  7                       Motor de execução       Trabalhos aprovados
                                                  podem ser implementados
                                                  em worktrees isolados

  8                       Code Review + PO        Os ciclos de revisão de
                                                  PR e validação de
                                                  produto funcionam

  9                       Extensibilidade         Novos provedores,
                                                  agentes e temas podem
                                                  ser instalados ou
                                                  configurados
  -----------------------------------------------------------------------

As fases podem se sobrepor quando fizer sentido, mas o cenário de aceite
do MVP deve ser comprovado antes da implementação de execução autônoma
de código.

## 19. Decisões em aberto

As decisões abaixo permanecem intencionalmente pendentes:

1.  **Ambiente de execução:** inicialmente apenas local ou local com uma
    opção futura de execução na nuvem.
2.  **Framework da TUI:** confirmar OpenTUI por meio de um protótipo e
    comparar manutenção e compatibilidade com alternativas como Ink.
3.  **Protocolos dos provedores:** determinar quais CLIs oferecem
    execução não interativa confiável, saída estruturada, streaming e
    retomada de sessão.
4.  **Autenticação do GitHub:** finalizar GitHub App versus configuração
    local autenticada pela pessoa usuária, incluindo permissões de
    Projects.
5.  **Esquema dos tickets:** finalizar os esquemas versionados de
    TypeScript e do banco de dados.
6.  **Armazenamento de contexto:** definir como pacotes grandes de
    contexto e referências de código serão armazenados e versionados.
7.  **Concorrência:** definir como tickets simultâneos evitarão
    alterações conflitantes e aprovações desatualizadas.
8.  **Responsabilidade em múltiplos repositórios:** finalizar convenções
    para Issues principais e secundárias.
9.  **Precedência de configurações:** definir substituições globais, por
    repositório e por usuário.
10. **Distribuição:** decidir empacotamento, instalação, atualizações e
    descoberta de plugins depois que a arquitetura do MVP for validada.

## 20. Critérios para considerar a arquitetura pronta

A fundação estará pronta para implementação quando:

-   Os contratos de Ticket, Agent, Provider e Workflow estiverem
    especificados e revisados.
-   As máquinas de estado de planejamento e execução estiverem
    documentadas.
-   As restrições de execução e autenticação de provedores estiverem
    validadas com uma CLI real.
-   As operações de Issue e Project do GitHub estiverem validadas com as
    permissões pretendidas.
-   O cenário de aceite do MVP puder ser testado.
-   Os limites de permissão e os pontos de aprovação humana estiverem
    explícitos.
-   As decisões em aberto que bloqueiam a primeira fase de implementação
    estiverem resolvidas.

## 21. Especificações arquiteturais (rascunho para revisão)

Os contratos detalhados são mantidos em `architecture/specifications/`:
Ticket System, Agent System, Provider System, Workflow Engine e Technical
Prototype Plan. Os diagramas de arquitetura ficam em
`architecture/diagrams/`. Esses documentos detalham a fundação sem
aprovar suas decisões pendentes. Declarações de capacidade dos
provedores variam por versão e devem ser validadas novamente contra as
versões de CLI fixadas.

As especificações estabelecem identidade e histórico imutáveis de
tickets, fixação das revisões de requisitos e contexto, transferência de
contexto curada, transições controladas pelo orquestrador, conclusão
baseada em evidências, modos explícitos de análise e execução do
Developer, negociação conservadora de capacidades de provedores e
invalidação de aprovações quando mudanças relevantes ocorrerem.
Consulte as especificações para decisões pendentes e restrições.

Até lá, este documento deve ser tratado como a fundação técnica em
evolução e atualizado à medida que as decisões forem validadas.
