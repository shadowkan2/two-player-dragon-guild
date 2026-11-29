# Two Player Dragon Guild

Crie um Web App responsivo (estilo PWA, otimizado para uso fluido tanto em desktop quanto em dispositivos móveis) de produtividade gamificada para um casal que mora junto e é sócio na mesma empresa.

### 1. Identidade Visual e Temática (Estilo Sword Art Online / RPG Futurista)

- **Estética:** Inspirada na interface do anime Sword Art Online (SAO). Menus limpos, minimalistas, flutuantes e translúcidos (glassmorphism), com ícones vetoriais modernos.

- **Paleta de Cores:** Modo escuro (Dark Mode) elegante como padrão (fundo #0B0F19), cartões translúcidos (#151C2C), destaques em azul neon ciano (#00E5FF), dourado para recompensas (#FFD700) e barras de HP dinâmicas (verde para saudável, amarelo para atenção, vermelho para perigo).

- **Personalização Inicial:** Permita que o casal edite facilmente o Nome da Guilda, os Nomes dos dois Jogadores (Avatares) e o Nome do Mascote a qualquer momento nas configurações ou clicando sobre eles.

### 2. Sistema de Usuários, Avatares e Mascote Dragão

- **Autenticação para Casal:** Dois perfis vinculados à mesma Guilda (Jogador 1 e Jogador 2), com sincronização em tempo real entre dispositivos.

- **Avatares Individuais:** Cada jogador tem seu perfil estilo anime, barra de HP individual (0 a 100), barra de XP, Nível atual e Patente (Aprendiz -> Aventureiro -> Cavaleiro -> Estrategista -> Mestre da Guilda).

- **Mascote Dragão (Compartilhado):** Um dragão virtual em estilo anime no centro do painel principal, inicialmente sem nome (editável pelo casal). Ele possui uma barra de HP compartilhada (0 a 100) e estágios de evolução visual (Ovo de Dragão -> Dragão Filhote -> Dragão Jovem -> Dragão Guardião -> Dragão Lendário) que evoluem conforme o nível combinado do casal.

### 3. Organização das Missões e Frequências Inteligentes

Todas as tarefas devem ter um **botão de Editar** (para alterar nome, categoria ou mudar a frequência entre Diária, Semanal, Quinzenal ou Única) e um botão de Excluir, além de um botão "+ Nova Missão".

#### A. Hábitos Saudáveis (Individuais)

Cada jogador tem sua própria lista de hábitos diários. Já devem vir pré-cadastrados para ambos os jogadores:

- Beber 3L de água

- Academia / Cardio

- Dormir até 23h

- Acordar às 8h

- Comer fruta

*(Deixe bem visível o botão "+ Adicionar Hábito Pessoal" para que cada um cadastre coisas específicas da sua rotina, como tomar remédios diários).*

- **Recompensa:** Cada hábito concluído restaura +5 HP do jogador e dá +10 XP e +5 Moedas.

#### B. Deveres da Casa (Compartilhados - "Quem fizer, marca")

As tarefas da casa não têm dono fixo. Quando qualquer um dos dois concluir, o sistema identifica quem clicou e entrega o XP e as Moedas diretamente para quem realizou a tarefa, além de curar +5 HP do Dragão. Já devem vir pré-cadastradas divididas por frequência:

- **Diárias (Reseta todo dia - +15 XP / +10 Moedas):**

  - Arrumar a cama

  - Lavar fogão e balcão

  - Limpar caixa dos gatos

  - Arrumar a sala

  - Organizar o quarto

- **Semanais (Meta de Segunda a Domingo - +40 XP / +25 Moedas):**

  - Lavar o banheiro do casal

  - Lavar banheiro social

  - Trocar roupa de banho e cama

  - Lavar roupa

  - Estender a roupa

  - Recolher e dobrar a roupa

  - Limpar chão do quarto

  - Limpar chão da cozinha

  - Limpar chão da sala

  - Lavar área de serviço

  - Tirar pó da sala

  - Tirar pó da cozinha

  - Tirar pó do quarto

  - Tirar pó da área de serviço

- **Quinzenais (Meta a cada 15 dias - +80 XP / +50 Moedas):**

  - Lavar o box do banheiro do casal

  - Lavar box do banheiro social

  - Lavar a geladeira

  - Lavar os espelhos

  - Lavar os vidros

  - Lavar a garagem

#### C. Missões da Empresa (Individuais / Sócios)

- Começa vazia para que cada sócio cadastre suas próprias demandas profissionais (com opção de definir responsável, prazo e frequência: Única, Diária, Semanal ou Quinzenal).

- **Recompensa:** Dá +50 XP e +30 Moedas por missão concluída.

### 4. Mecânica de Risco, Dano e Evolução

- **Penalidade por Procrastinação:** Ao encerrar o ciclo (diário para diárias, domingo à noite para semanais, e a cada 15 dias para quinzenais), tarefas não concluídas causam dano:

  - Hábito ou tarefa da empresa não feita: -15 HP no jogador responsável e -10 HP no Dragão.

  - Tarefa da casa não feita no prazo: -10 HP em ambos os jogadores e -15 HP no Dragão.

- **Estado Crítico (Morte do Dragão):** Se o HP do Dragão chegar a 0, ele entra em estado "Desmaiado/Crítico" com alerta visual vermelho. Para revivê-lo com 50% de HP, o casal precisa cumprir uma "Missão de Resgate" (concluir 100% das tarefas diárias do dia seguinte sem falhas).

### 5. Loja de Recompensas Reais (Taverna)

- **Economia:** Cada jogador acumula suas próprias moedas e pode transferir moedas para o "Baú da Guilda" para resgatar prêmios em casal.

- **Recompensas Pré-Cadastradas:**

  1. **Massagem Relaxante** (Individual - Custo: 100 Moedas)

  2. **Noite do Sushi** (Baú do Casal - Custo: 300 Moedas)

  3. **Pedir Lanche** (Baú do Casal - Custo: 200 Moedas) -> **Regra Especial (Bloqueio por Mérito):** Este item deve aparecer com um cadeado e só é desbloqueado para compra quando o casal completar 7 dias seguidos (uma semana completa) cumprindo seus hábitos saudáveis. Mostre uma barra de progresso "7/7 dias saudáveis" nele.

- Inclua botão "+ Nova Recompensa" para o casal cadastrar novos prêmios customizados.

### 6. Navegação e Telas Principais

Crie uma barra de navegação limpa (lateral no PC, inferior no celular) com 4 abas:

1. **Quartel-General (Dashboard):** Mostra os 2 avatares, o Dragão da Guilda no centro com sua barra de vida e evolução, e as missões pendentes de hoje.

2. **Quadro de Missões:** Lista organizada por abas/filtros (Hábitos, Casa, Empresa e por Frequência: Diárias, Semanais, Quinzenais), com botões fáceis de concluir, editar e criar.

3. **Taverna (Recompensas):** Loja de prêmios com saldo individual, Baú da Guilda e o status de desbloqueio do "Pedir Lanche".

4. **Arquivo de Conquistas (Histórico):** Lista completa de todas as tarefas concluídas (mostrando quem fez, data e pontos ganhos), histórico de recompensas resgatadas e medalhas desbloqueadas.

### Requisitos Técnicos

- Utilize React, Tailwind CSS e ícones Lucide-React.

- Prepare a estrutura de dados para integração com Supabase (autenticação e sincronização em tempo real entre os dois usuários), mas inclua dados iniciais funcionais (mock data) na primeira carga para podermos testar e alternar entre Jogador 1 e Jogador 2 imediatamente.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://two-player-dragon-guild.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/34f838ed-a54d-5ae1-aac2-54303bfa1509).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
