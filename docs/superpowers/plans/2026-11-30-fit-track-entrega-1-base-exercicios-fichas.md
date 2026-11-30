# fit-track, entrega 1: base, exercícios e fichas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar o fit-track instalado no Samsung Galaxy S23 do usuário com o ambiente pronto, o repositório público no ar, e as áreas de Exercícios e Fichas funcionando de ponta a ponta sobre um banco local.

**Architecture:** App Expo com Expo Router e três camadas, com dependência só de cima para baixo: `src/domain` (regras puras, sem React e sem banco), `src/db` (esquema Drizzle, migrações e repositórios sobre SQLite) e a interface (`app/` e `src/ui`). A interface nunca acessa o banco diretamente: fala com repositórios, que recebem o banco por parâmetro para poderem ser testados em Node com SQLite em memória.

**Tech Stack:** Expo SDK 58 (React Native 0.88, arquitetura nova), TypeScript estrito, Expo Router, expo-sqlite, Drizzle ORM, pnpm, Jest 30 com jest-expo e `@testing-library/react-native` 14 ou superior, ESLint, Prettier, lucide-react-native, react-native-svg, fontes Barlow e Barlow Condensed.

**Spec:** [docs/superpowers/specs/2026-11-30-fit-track-design.md](../specs/2026-11-30-fit-track-design.md). As telas de referência estão em [docs/superpowers/specs/telas/](../specs/telas/README.md); cada tarefa de interface cita o arquivo da tela que implementa. Leia a spec e a tela citada antes de começar uma tarefa.

Este é o primeiro de quatro planos, um por entrega instalável: (1) base, exercícios e fichas; (2) registro do treino; (3) planejamento e calendário; (4) análises. Os planos 2 a 4 serão escritos depois que a entrega anterior estiver no aparelho.

## Global Constraints

- Plataforma: só Android. Aparelho de referência: Samsung Galaxy S23, Android 17, One UI 9.0. Nada de iOS nem de web.
- Tudo local: o app não faz nenhuma chamada de rede e funciona inteiro sem internet. Nenhuma dependência de serviço pago nem de conta em serviço externo para compilar ou rodar.
- Interface inteira em português do Brasil. Números e datas no formato brasileiro: vírgula decimal (`62,5`), datas `dd/mm/aaaa`.
- Código inteiro em inglês: identificadores, nomes de tabelas, comentários, nomes de testes, mensagens de scripts e mensagens de commit. O `README.md` também é em inglês. Só os textos que o usuário vê dentro do app ficam em português do Brasil; o documento de desenho e os planos continuam em português.
- Tema escuro único. Nenhuma cor escrita à mão fora de `src/theme/tokens.ts`. Valores exatos da paleta: fundo `#000000`; superfícies `#0E0F10`, `#141516`, `#202224`, `#2A2C2F`; linhas `#1F2123`, `#33363A`, `#4A4E53`; texto `#F2F0EA`, `#B9BBBF`, `#8C9096`, `#6E7278`; destaque e trabalho `#F2B824`; aquecimento `#5B9BF0`; repetições `#5FD4A8`; perigo `#F08A7B`.
- O verde `#5FD4A8` é usado só para repetições. Confirmações e estados de "concluído" não usam verde.
- Ícones de uma única biblioteca (lucide-react-native). Fontes embutidas no app: Barlow (texto) e Barlow Condensed (títulos e números).
- Todo registro do banco tem `id` (UUID gerado no aparelho), `createdAt` e `updatedAt` em milissegundos desde a época. Carga sempre em gramas, como inteiro. Arquivar no lugar de apagar, exceto ficha nunca usada.
- "Salvar" fica no topo das telas de edição. Uma ação que apaga nunca fica encostada no botão principal da tela. Sair de uma edição com mudanças não salvas pede confirmação.
- Todo erro passa por um caminho único que grava no registro local e mostra o toast "Aconteceu um erro" com o botão "Copiar log". Nenhum `catch` vazio. Dados de treino não entram no log.
- Repositório público: nenhum dado pessoal, senha, chave de assinatura ou dado real de treino entra no git. A pasta `.superpowers/` e a pasta `android/` gerada ficam fora do versionamento.
- TypeScript em modo estrito, sem `any` explícito. Lint, verificação de tipos e testes passam antes de cada commit.
- Instalação de ferramentas sem `sudo`: tudo na pasta do usuário.

## Review Focus

Cinco condições que a spec implica e que os testes das tarefas, sem estes acréscimos, não exercitariam. Cada uma tem o seu teste na tarefa indicada.

1. **Atualizar o app com dados já gravados.** Rodar as migrações e a carga inicial duas vezes não pode duplicar grupos ou exercícios, nem ressuscitar um exercício que o usuário renomeou ou arquivou. Teste na tarefa 5.
2. **Carga digitada em formatos inesperados.** `62,5`, `62.5`, ` 60 `, vazio, `abc`, negativo e valor absurdo: o campo aceita os dois separadores, ignora espaços, e recusa o resto sem quebrar. Teste na tarefa 6.
3. **Nomes que diferem só por acento, maiúscula ou espaço.** "Bíceps", "biceps " e "BÍCEPS" são o mesmo grupo; "Remada curvada" duas vezes é exercício repetido. Testes nas tarefas 6 e 7.
4. **Salvar uma ficha pela metade.** Se a gravação falhar no meio, nada fica gravado: nem a ficha parcial, nem uma versão no histórico. Salvar sem ter mudado nada não cria versão. Teste na tarefa 10.
5. **Ficha vazia ou incompleta.** Sem nome, sem variação, variação sem exercício, exercício sem série, ou dias fixos sem nenhum dia marcado: o salvamento é recusado com uma mensagem que diz o que falta. Teste na tarefa 9.

---

## File Structure

```text
.github/workflows/ci.yml            lint, tipos e testes a cada push
app/                                rotas do Expo Router
  _layout.tsx                       fontes, migrações, carga inicial, provedores de toast e de erro
  (tabs)/_layout.tsx                as cinco abas, com ícones
  (tabs)/index.tsx                  Hoje (provisória nesta entrega)
  (tabs)/calendar.tsx               Calendário (provisória)
  (tabs)/routines.tsx               lista de fichas
  (tabs)/exercises.tsx              lista de exercícios
  (tabs)/analysis.tsx               Análises (provisória)
  exercises/new.tsx, exercises/[id].tsx, exercises/archived.tsx
  routines/new.tsx, routines/[id]/index.tsx
  routines/[id]/exercise/[itemId].tsx   séries previstas
  routines/[id]/history.tsx, routines/archived.tsx
  pick-exercise.tsx                 seletor de exercício com busca
  settings.tsx
src/theme/tokens.ts, fonts.ts
src/ui/                             componentes sem regra de negócio
  AppText.tsx, Screen.tsx, TopBar.tsx, Button.tsx, IconButton.tsx, Tag.tsx,
  Chip.tsx, Segmented.tsx, TextField.tsx, Stepper.tsx, Menu.tsx, ConfirmDialog.tsx,
  SearchField.tsx, Icon.tsx
src/ui/toast/ToastProvider.tsx, useToast.ts
src/errors/errorLog.ts, reportError.ts, ErrorBoundary.tsx
src/db/schema.ts, client.ts, types.ts, seed.ts, seedData.ts
src/db/testing/createTestDb.ts
src/db/repositories/settings.ts, muscleGroups.ts, exercises.ts, routines.ts
src/domain/text.ts                  normalização e busca
src/domain/load.ts                  gramas e texto
src/domain/duration.ts              "1 min 30 s"
src/domain/routines/types.ts, recurrence.ts, validate.ts, versioning.ts
src/features/exercises/…            formulário e lista, com os seus testes
src/features/routines/…             editor de ficha, com os seus testes
plugins/withReleaseSigning.js       assinatura do APK a partir de propriedades do Gradle
scripts/check-env.sh, build-icons.mjs, build-apk.sh, install-apk.sh
drizzle/                            migrações geradas
```

Os testes ficam ao lado do arquivo que testam, com o sufixo `.test.ts` ou `.test.tsx`.

---

### Task 1: Ambiente de desenvolvimento

**Files:**

- Create: `scripts/check-env.sh`
- Modify: `~/.zshrc` (bloco delimitado por comentários `# >>> fit-track` e `# <<< fit-track`)

**Interfaces:**

- Produces: `JAVA_HOME`, `ANDROID_HOME` e `adb`, `sdkmanager`, `keytool` no `PATH` em qualquer shell novo; `scripts/check-env.sh`, que sai com código 0 quando tudo está no lugar.

- [ ] **Step 1: Escrever `scripts/check-env.sh`**

O script verifica, na ordem, e imprime uma linha `ok` ou `FALTA` para cada item: Node 20 ou superior; pnpm; `java -version` contendo `17.`; `ANDROID_HOME` apontando para uma pasta existente; `adb version`; `sdkmanager --list_installed` contendo `platforms;android-36`, `platform-tools` e uma entrada `build-tools;36.`. Sai com 1 se qualquer item faltar.

- [ ] **Step 2: Rodar e ver falhar**

Run: `bash scripts/check-env.sh`
Expected: código de saída 1, com `FALTA` para Java, `ANDROID_HOME`, `adb` e os pacotes do SDK.

- [ ] **Step 3: Instalar o JDK 17 na pasta do usuário**

Baixar o Temurin JDK 17 para Linux x64 em formato `tar.gz` do site da Adoptium e extrair em `~/.local/share/fit-track/jdk-17`. Não usar `apt` nem `sudo`.

- [ ] **Step 4: Instalar o kit do Android na pasta do usuário**

Baixar o pacote "Command line tools only" para Linux da página de downloads do Android Studio, extrair em `~/Android/Sdk/cmdline-tools/latest`, aceitar as licenças com `sdkmanager --licenses` e instalar `platform-tools`, `platforms;android-36` e a versão mais recente de `build-tools;36.x`.

- [ ] **Step 5: Gravar as variáveis no `~/.zshrc`**

Acrescentar, dentro do bloco delimitado: `JAVA_HOME=$HOME/.local/share/fit-track/jdk-17`, `ANDROID_HOME=$HOME/Android/Sdk`, e ao `PATH` as pastas `$JAVA_HOME/bin`, `$ANDROID_HOME/platform-tools` e `$ANDROID_HOME/cmdline-tools/latest/bin`. Se o bloco já existir, substituir em vez de duplicar.

- [ ] **Step 6: Rodar e ver passar**

Run: `zsh -ic 'bash scripts/check-env.sh'`
Expected: todas as linhas `ok`, código de saída 0.

O commit desta tarefa acontece na tarefa 2, que cria o repositório.

### Task 2: Repositório público

**Files:**

- Create: `.gitignore`, `LICENSE`, `README.md`

**Interfaces:**

- Produces: repositório git local na branch `main` e repositório público `fit-track` na conta GitHub autenticada, com `origin` configurado.

- [ ] **Step 1: Criar `.gitignore`**

Ignorar: `node_modules/`, `.expo/`, `dist/`, `android/`, `ios/`, `.superpowers/`, `*.keystore`, `*.jks`, `*.apk`, `*.aab`, `.env*`, `coverage/`.

- [ ] **Step 2: Criar `LICENSE` (MIT) e `README.md`**

`LICENSE`: texto padrão da licença MIT, ano 2026, titular igual ao `user.name` do git. `README.md`, em inglês: o que é o fit-track em duas frases; a imagem `docs/superpowers/specs/telas/10-treino-estilo-final.png`; estado do projeto ("em construção, entrega 1 de 4"); requisitos; como preparar o ambiente (`scripts/check-env.sh`); onde estão o desenho e as telas; licença.

- [ ] **Step 3: Conferir que nada sensível será publicado**

Run: `git init -b main && git add -A && git status --short`
Expected: aparecem `docs/`, `scripts/`, `.gitignore`, `LICENSE`, `README.md`; não aparece nada de `.superpowers/`.

Run: `git grep -n -I -i -E "password|secret|token|key=|@gmail|@hotmail|@outlook" --cached`
Expected: nenhuma ocorrência que seja credencial ou endereço de e-mail. Se houver, remover antes de seguir.

- [ ] **Step 4: Primeiro commit e publicação**

```bash
git commit -m "docs: add design spec, screens, icon and environment check"
gh repo create fit-track --public --source . --remote origin --push \
  --description "Registro de treinos de musculação para Android, com acompanhamento de carga e repetições"
```

Expected: `gh repo view --json visibility,url` devolve `"visibility":"PUBLIC"` e a URL do repositório.

### Task 3: Projeto Expo com ferramentas de qualidade

**Files:**

- Create: `package.json`, `app.json`, `tsconfig.json`, `.npmrc`, `babel.config.js`, `metro.config.js`, `eslint.config.js`, `.prettierrc`, `.husky/pre-commit`, `.github/workflows/ci.yml`, `scripts/build-icons.mjs`, `assets/icon.png`, `assets/adaptive-foreground.png`, `assets/adaptive-monochrome.png`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`
- Test: `app/(tabs)/index.test.tsx`

**Interfaces:**

- Produces: scripts `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format`, `pnpm icons`; o app abre numa tela preta com o texto "Hoje".

- [ ] **Step 1: Gerar o projeto**

Criar o projeto com `pnpm create expo-app` numa pasta temporária, no SDK 58, com Expo Router e TypeScript (se o modelo padrão não trouxer os dois, usar a opção `--template` que traz), e mover o conteúdo para a raiz do repositório sem sobrescrever `README.md`, `LICENSE`, `.gitignore`, `docs/` e `scripts/`. Apagar o código de exemplo do modelo. Criar `.npmrc` com `node-linker=hoisted`.

- [ ] **Step 2: Configurar `app.json`**

`name`: `fit-track`; `slug`: `fit-track`; `scheme`: `fittrack`; `version`: `0.1.0`; `orientation`: `portrait`; `userInterfaceStyle`: `dark`; `backgroundColor`: `#000000`; `platforms`: `["android"]`; `android.package`: `io.github.pleaobraga.fittrack`; `android.adaptiveIcon` com `foregroundImage`, `monochromeImage` e `backgroundColor` `#000000`; `icon`: `./assets/icon.png`; tela de abertura preta com o ícone.

- [ ] **Step 3: Escrever `scripts/build-icons.mjs`**

Converte, com a dependência de desenvolvimento `sharp`, os SVG de `docs/superpowers/specs/telas/icone/` em PNG de 1024 pixels: `icone.svg` para `assets/icon.png`, `icone-frente.svg` para `assets/adaptive-foreground.png`, `icone-uma-cor.svg` para `assets/adaptive-monochrome.png`. Registrar como script `icons` no `package.json` e rodar.

- [ ] **Step 4: Ligar TypeScript estrito, ESLint, Prettier, Husky e Jest**

`tsconfig.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`, alias `@/*` para `src/*`, `"types": ["jest"]`. ESLint com a configuração do Expo mais a regra `@typescript-eslint/no-explicit-any` como erro. Jest: `"preset": "jest-expo"`, com o `transformIgnorePatterns` que a documentação do Expo indica para pnpm, e `@testing-library/react-native` 14 ou superior. Scripts: `test` (`jest`), `lint`, `typecheck` (`tsc --noEmit`), `format`. `.husky/pre-commit` roda `pnpm lint && pnpm typecheck && pnpm test`.

- [ ] **Step 5: Escrever o teste que falha**

```tsx
// app/(tabs)/index.test.tsx
it('shows the Hoje title', () => {
  render(<TodayScreen />);
  expect(screen.getByText('Hoje')).toBeOnTheScreen();
});
```

Run: `pnpm test app/\(tabs\)/index.test.tsx`
Expected: FAIL, `TodayScreen` não existe.

- [ ] **Step 6: Criar as rotas mínimas**

`app/_layout.tsx` com um `Stack` sem cabeçalho e fundo `#000000`; `app/(tabs)/_layout.tsx` com uma aba só por enquanto; `app/(tabs)/index.tsx` exportando por padrão `TodayScreen`, que mostra o texto "Hoje".

- [ ] **Step 7: Rodar tudo**

Run: `pnpm lint && pnpm typecheck && pnpm test`
Expected: tudo passa.

- [ ] **Step 8: Integração contínua**

`.github/workflows/ci.yml`: a cada `push` e `pull_request`, em `ubuntu-latest`, com Node 22 e pnpm, rodar `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck` e `pnpm test`.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: scaffold Expo app with strict TypeScript, lint, tests and CI"
git push
```

Expected: `gh run watch` termina com sucesso.

### Task 4: Tema e componentes de base

**Files:**

- Create: `src/theme/tokens.ts`, `src/theme/fonts.ts`, e em `src/ui/`: `AppText.tsx`, `Screen.tsx`, `TopBar.tsx`, `Button.tsx`, `IconButton.tsx`, `Tag.tsx`, `Chip.tsx`, `Segmented.tsx`, `TextField.tsx`, `Stepper.tsx`, `Menu.tsx`, `ConfirmDialog.tsx`, `SearchField.tsx`, `Icon.tsx`
- Modify: `app/_layout.tsx` (carregar as fontes antes de mostrar o app)
- Test: `src/theme/tokens.test.ts`, `src/ui/Button.test.tsx`, `src/ui/Segmented.test.tsx`, `src/ui/TextField.test.tsx`

**Interfaces:**

- Produces:
  - `colors`, `spacing`, `radius`, `typography` em `src/theme/tokens.ts`. Chaves de `colors`: `background`, `surface0` a `surface3`, `line1` a `line3`, `text`, `textSecondary`, `textMuted`, `textFaint`, `accent`, `warmup`, `reps`, `danger`.
  - `AppText({ variant: 'title' | 'heading' | 'body' | 'label' | 'caption' | 'number', color?, children })`
  - `Button({ label, onPress, variant: 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger', icon?, disabled?, testID? })`
  - `IconButton({ icon, onPress, accessibilityLabel })`
  - `Tag({ label })`, `Chip({ label, selected, onPress, dashed? })`
  - `Segmented<T extends string>({ options: { value: T; label: string }[], value, onChange })`
  - `TextField({ label, value, onChangeText, placeholder?, keyboardType?, error? })`
  - `Stepper({ value, onChange, min, max, format: (n: number) => string })`
  - `Menu({ items: { label: string; icon: IconName; onPress: () => void; danger?: boolean }[] })`, aberto por um `IconButton` de três pontos
  - `ConfirmDialog({ visible, title, message, confirmLabel, cancelLabel, danger?, onConfirm, onCancel })`
  - `SearchField({ value, onChangeText, placeholder, autoFocus? })`
  - `Icon({ name: IconName, size?, color? })`, onde `IconName` é a união dos nomes usados no app
  - `TopBar({ title, onBack?, right? })`, `Screen({ children, scroll? })`

- [ ] **Step 1: Testes que falham**

```ts
// src/theme/tokens.test.ts
it('uses the approved palette', () => {
  expect(colors.background).toBe('#000000');
  expect(colors.accent).toBe('#F2B824');
  expect(colors.warmup).toBe('#5B9BF0');
  expect(colors.reps).toBe('#5FD4A8');
  expect(colors.danger).toBe('#F08A7B');
  expect(colors.text).toBe('#F2F0EA');
});
```

```tsx
// src/ui/Button.test.tsx
it('calls onPress', () => { /* press "Salvar" -> onPress called once */ });
it('does not call onPress when disabled', () => { /* disabled -> never called */ });
// src/ui/Segmented.test.tsx
it('reports the chosen value', () => { /* press "Dias da semana" -> onChange('weekdays') */ });
// src/ui/TextField.test.tsx
it('shows the error text', () => { /* error="Informe o nome" -> visible */ });
```

Run: `pnpm test src/theme src/ui`
Expected: FAIL, módulos inexistentes.

- [ ] **Step 2: Implementar os tokens**

Valores de cor copiados da seção Global Constraints. `typography.title` e `typography.number` usam Barlow Condensed 600; os demais usam Barlow 400, 500 ou 600.

- [ ] **Step 3: Implementar as fontes e os componentes**

`src/theme/fonts.ts` exporta `useAppFonts(): boolean` com `@expo-google-fonts/barlow` e `@expo-google-fonts/barlow-condensed`. Os componentes seguem a aparência das telas `05-fichas` e `07-exercicios`: botão principal amarelo com texto preto, alvos de toque de pelo menos 44 pontos, e todo `IconButton` com `accessibilityLabel` obrigatório.

- [ ] **Step 4: Rodar os testes**

Run: `pnpm test src/theme src/ui && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add design tokens, fonts and base UI components"
```

### Task 5: Banco local, carga inicial e configurações

**Files:**

- Create: `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/types.ts`, `src/db/testing/createTestDb.ts`, `src/db/seed.ts`, `src/db/seedData.ts`, `src/db/repositories/settings.ts`, `drizzle/` (gerado)
- Modify: `babel.config.js` e `metro.config.js` (arquivos `.sql`, como no guia do Drizzle para Expo), `app/_layout.tsx` (rodar migrações e carga inicial antes de mostrar o app)
- Test: `src/db/seed.test.ts`, `src/db/repositories/settings.test.ts`

**Interfaces:**

- Produces:
  - `type Db`: banco Drizzle síncrono com o esquema do app. Tanto o banco real (expo-sqlite) quanto o de teste satisfazem esse tipo.
  - `getDb(): Db` em `src/db/client.ts`; `useDatabaseReady(): { ready: boolean; error: Error | null }`.
  - `createTestDb(): Db` em `src/db/testing/createTestDb.ts`: SQLite em memória, em Node, com as migrações de `drizzle/` aplicadas. Usar `better-sqlite3` com `drizzle-orm/better-sqlite3`; se o módulo nativo não compilar nesta versão do Node, usar `sql.js` com `drizzle-orm/sql-js`.
  - `seedDatabase(db: Db): void`, que pode ser chamada em toda abertura do app.
  - `getSettings(db): Settings`, `updateSettings(db, patch: Partial<Settings>): void`, com `type Settings = { secondsPerSet: number; defaultRestSeconds: number; loadStepGrams: number }`.
  - Tabelas, todas com `id`, `createdAt`, `updatedAt`:
    - `muscleGroups`: `name`, `nameNormalized` (única), `isBuiltin`, `sortOrder`
    - `exercises`: `name`, `nameNormalized`, `muscleGroupId`, `archivedAt` (nulo quando ativo), `seedKey` (nulo para os criados pelo usuário)
    - `routines`: `name`, `restSeconds` (nulo quando não definido), `recurrenceType` (`'rest_days' | 'weekdays'`), `restDays`, `weekdays` (JSON com números de 1, segunda, a 7, domingo), `startDate` (`aaaa-mm-dd`), `sortOrder`, `archivedAt`, `currentVersion`
    - `routineVariations`: `routineId`, `position`
    - `routineExercises`: `variationId`, `exerciseId`, `position`
    - `plannedSets`: `routineExerciseId`, `kind` (`'warmup' | 'work'`), `position`, `loadGrams` (nulo), `reps` (nulo)
    - `routineVersions`: `routineId`, `version`, `snapshot` (JSON), `summary` (JSON com lista de frases)
    - `settings`: `key` (chave primária), `value`
    - `errorLog`: `occurredAt`, `screen`, `action`, `message`, `stack`, `appVersion`
    - `appliedSeeds`: `seedKey` (chave primária)

- [ ] **Step 1: Testes que falham**

```ts
// src/db/seed.test.ts
it('loads 13 muscle groups and 90 exercises', () => {
  const db = createTestDb(); seedDatabase(db);
  expect(db.select().from(muscleGroups).all()).toHaveLength(13);
  expect(db.select().from(exercises).all()).toHaveLength(90);
});
it('uses the group order from the spec', () => {
  // names in order: Peito, Costas, Ombros, Trapézio, Bíceps, Tríceps, Antebraço,
  // Quadríceps, Posterior de coxa, Glúteos, Panturrilha, Abdômen, Lombar
});
it('is idempotent', () => {
  // seedDatabase twice -> still 13 and 90
});
it('does not bring back an exercise the user renamed or archived', () => {
  // seed; rename "Voador" to "Peck deck"; archive "Bom dia"; seed again
  // -> still 90 rows, "Peck deck" keeps its name, "Bom dia" stays archived
});
// src/db/repositories/settings.test.ts
it('returns the defaults', () => {
  expect(getSettings(createTestDb())).toEqual(
    { secondsPerSet: 60, defaultRestSeconds: 120, loadStepGrams: 2500 });
});
it('persists a change', () => { /* updateSettings({ loadStepGrams: 1000 }) -> getSettings reflects it */ });
```

Run: `pnpm test src/db`
Expected: FAIL, módulos inexistentes.

- [ ] **Step 2: Esquema, configuração do Drizzle e migração inicial**

Seguir o guia "Get started with Drizzle and Expo" na versão vigente no dia, incluindo as etiquetas de versão dos pacotes que ele indicar. Gerar a migração com `pnpm drizzle-kit generate`.

- [ ] **Step 3: `seedData.ts` e `seedDatabase`**

`seedData.ts` transcreve o anexo A da spec: os 13 grupos, na ordem do teste, e os 90 exercícios, cada um com uma `seedKey` estável derivada do nome original. `seedDatabase` insere só as `seedKey` que ainda não estão em `appliedSeeds`, e registra cada uma ali. É isso que impede a carga de recriar o que o usuário mudou.

- [ ] **Step 4: Cliente, tela de espera e configurações**

`useDatabaseReady` aplica as migrações e chama `seedDatabase`. `app/_layout.tsx` mostra fundo preto até `ready`, e passa `error` ao caminho de erro da tarefa 8.

- [ ] **Step 5: Rodar os testes e commit**

Run: `pnpm test src/db && pnpm typecheck`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add local database, migrations, seed data and settings"
```

### Task 6: Regras puras de texto, carga e duração

**Files:**

- Create: `src/domain/text.ts`, `src/domain/load.ts`, `src/domain/duration.ts`
- Test: `src/domain/text.test.ts`, `src/domain/load.test.ts`, `src/domain/duration.test.ts`

**Interfaces:**

- Produces:
  - `normalizeText(value: string): string`
  - `matchRanges(text: string, query: string): [start: number, end: number][]`
  - `matchesQuery(fields: string[], query: string): boolean`
  - `parseLoad(input: string): number | null` (devolve gramas)
  - `formatLoad(grams: number): string`
  - `formatSeconds(seconds: number): string`

- [ ] **Step 1: Testes que falham**

```ts
// text
expect(normalizeText('  Tríceps   FRANCÊS ')).toBe('triceps frances');
expect(normalizeText('Bíceps')).toBe(normalizeText('biceps '));
expect(matchRanges('Remada alta', 'rem')).toEqual([[0, 3]]);
expect(matchRanges('Tríceps testa', 'tri')).toEqual([[0, 3]]);   // acha apesar do acento
expect(matchRanges('Voador', 'xyz')).toEqual([]);
expect(matchesQuery(['Puxada alta pela frente', 'Costas'], 'costas')).toBe(true);
expect(matchesQuery(['Voador', 'Peito'], '')).toBe(true);        // busca vazia mostra tudo
// load
expect(parseLoad('62,5')).toBe(62500);
expect(parseLoad('62.5')).toBe(62500);
expect(parseLoad(' 60 ')).toBe(60000);
expect(parseLoad('0')).toBe(0);
expect(parseLoad('')).toBeNull();
expect(parseLoad('abc')).toBeNull();
expect(parseLoad('-5')).toBeNull();
expect(parseLoad('1000')).toBeNull();                            // acima de 999,9 kg
expect(parseLoad('62,55')).toBeNull();                           // mais de uma casa decimal
expect(formatLoad(62500)).toBe('62,5');
expect(formatLoad(60000)).toBe('60');
// duration
expect(formatSeconds(90)).toBe('1 min 30 s');
expect(formatSeconds(120)).toBe('2 min');
expect(formatSeconds(45)).toBe('45 s');
```

Run: `pnpm test src/domain`
Expected: FAIL.

- [ ] **Step 2: Implementar as seis funções**

`normalizeText` remove acentos com `normalize('NFD')`, passa para minúsculas, apara e reduz espaços repetidos a um. `matchRanges` devolve posições no texto original, não no normalizado.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/domain`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add text search, load and duration domain helpers"
```

### Task 7: Repositórios de grupos musculares e exercícios

**Files:**

- Create: `src/db/repositories/muscleGroups.ts`, `src/db/repositories/exercises.ts`
- Test: `src/db/repositories/exercises.test.ts`

**Interfaces:**

- Consumes: `Db`, `createTestDb`, `seedDatabase` (tarefa 5); `normalizeText` (tarefa 6).
- Produces:
  - `type MuscleGroup = { id: string; name: string; isBuiltin: boolean }`
  - `type ExerciseListItem = { id: string; name: string; group: MuscleGroup; lastDoneOn: string | null; archivedAt: number | null }`
  - `listMuscleGroups(db): MuscleGroup[]`: os que vêm com o app, na ordem da spec, seguidos dos criados pelo usuário em ordem alfabética.
  - `listExercises(db, opts?: { archived?: boolean }): ExerciseListItem[]`, em ordem alfabética pelo nome normalizado. `lastDoneOn` é sempre `null` nesta entrega.
  - `type ExerciseDetail = ExerciseListItem & { usedIn: { routineName: string; variationLabels: string[] }[] }`
  - `getExercise(db, id): ExerciseDetail | null`. Nesta tarefa `usedIn` é sempre vazio; a tarefa 10 passa a preenchê-lo.
  - `saveExercise(db, input: { id?: string; name: string; group: { id: string } | { newName: string } }): { id: string }`
  - `archiveExercise(db, id): void`, `unarchiveExercise(db, id): void`
  - `class ValidationError extends Error`, com o construtor `(field: string, message: string)` e a propriedade `field`, exportada de `src/db/types.ts`.

- [ ] **Step 1: Testes que falham**

```ts
it('lists exercises alphabetically ignoring accents', () => { /* "Abdominal infra" antes de "Afundo" */ });
it('creates an exercise in an existing group', () => { /* saveExercise -> aparece na lista com o grupo */ });
it('rejects an empty name', () => {
  expect(() => saveExercise(db, { name: '  ', group: { id } }))
    .toThrow(new ValidationError('name', 'Informe o nome do exercício.'));
});
it('rejects a duplicate name ignoring case and accents', () => {
  // "remada CURVADA com barra" -> ValidationError('name', 'Já existe um exercício com esse nome.')
});
it('allows keeping its own name when editing', () => { /* salvar o mesmo exercício sem mudar o nome não falha */ });
it('creates a new group from "Outro"', () => {
  // group: { newName: 'Adutores' } -> grupo criado com isBuiltin false
});
it('reuses an existing group when the new name matches one', () => {
  // group: { newName: ' bíceps ' } -> usa o grupo "Bíceps", continuam 13 grupos
});
it('rejects an empty new group name', () => { /* ValidationError('group', 'Informe o nome do grupo.') */ });
it('removes a user group that no exercise uses anymore', () => {
  // cria "Adutores" com um exercício; move o exercício para "Glúteos" -> "Adutores" some
});
it('never removes a built-in group', () => { /* arquivar todos os de "Lombar" -> "Lombar" continua na lista */ });
it('hides archived exercises from the default list and shows them when asked', () => {});
```

Run: `pnpm test src/db/repositories/exercises.test.ts`
Expected: FAIL.

- [ ] **Step 2: Implementar os dois repositórios**

`saveExercise` roda numa transação. A limpeza de grupos criados pelo usuário acontece dentro de `saveExercise` e de `archiveExercise`, e considera também os exercícios arquivados: um grupo só some quando nenhum exercício, ativo ou arquivado, aponta para ele.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/db/repositories/exercises.test.ts`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add muscle group and exercise repositories"
```

### Task 8: Erros, registro de erros e toasts

**Files:**

- Create: `src/errors/errorLog.ts`, `src/errors/reportError.ts`, `src/errors/ErrorBoundary.tsx`, `src/ui/toast/ToastProvider.tsx`, `src/ui/toast/useToast.ts`
- Modify: `app/_layout.tsx` (provedores, manipulador global)
- Test: `src/errors/errorLog.test.ts`, `src/ui/toast/ToastProvider.test.tsx`

**Interfaces:**

- Consumes: `Db` e a tabela `errorLog` (tarefa 5).
- Produces:
  - `useToast(): { show(input: { message: string; action?: { label: string; onPress: () => void } }): void; showError(entry: ErrorEntry): void }`
  - `type ErrorContext = { screen: string; action: string }`
  - `reportError(error: unknown, context: ErrorContext): void`: grava no registro e mostra o toast de erro.
  - `recordError(db, error, context, now?): ErrorEntry`, `listErrors(db): ErrorEntry[]`, `formatErrorLog(entries: ErrorEntry[]): string`
  - `<ErrorBoundary screen="...">`

- [ ] **Step 1: Testes que falham**

```ts
// errorLog
it('keeps only the 50 most recent errors', () => { /* grava 55 -> listErrors devolve 50, a mais nova primeiro */ });
it('formats an entry with date, screen, action, message, stack and app version', () => {
  // formatErrorLog contém "30/11/2026 18:42", "Tela: Editar ficha", "Ação: salvar",
  // a mensagem, o rastro e "Versão: 0.1.0"
});
it('accepts a non-Error value', () => { /* recordError(db, 'falhou', ctx).message === 'falhou' */ });
```

```tsx
// ToastProvider
it('shows a confirmation toast that goes away by itself', () => {
  // show({ message: 'Ficha C arquivada' }) -> visível; após 4 s de relógio falso -> some
});
it('runs the toast action', () => { /* action "Desfazer" -> onPress chamado, toast some */ });
it('shows the error toast until dismissed', () => {
  // showError -> "Aconteceu um erro" e o botão "Copiar log" visíveis; após 10 s continuam
});
it('copies the log to the clipboard', () => {
  // pressionar "Copiar log" -> Clipboard.setStringAsync chamado com formatErrorLog da entrada
});
it('does not use green on the confirmation icon', () => {
  // a cor do ícone do toast de confirmação é colors.text, não colors.reps
});
```

Run: `pnpm test src/errors src/ui/toast`
Expected: FAIL.

- [ ] **Step 2: Implementar**

O texto do toast de erro é exatamente `Aconteceu um erro` e o do botão é `Copiar log`. `reportError` nunca lança: se gravar no banco falhar, ainda assim mostra o toast, com uma entrada montada em memória. `app/_layout.tsx` instala o manipulador global de erros de JavaScript e o de promessas rejeitadas, os dois chamando `reportError` com `screen: 'app'`. A cópia usa `expo-clipboard`.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/errors src/ui/toast`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add central error handling, error log and toasts"
```

### Task 9: Regras puras de fichas

**Files:**

- Create: `src/domain/routines/types.ts`, `recurrence.ts`, `validate.ts`, `versioning.ts`
- Test: `src/domain/routines/recurrence.test.ts`, `validate.test.ts`, `versioning.test.ts`

**Interfaces:**

- Consumes: `formatSeconds` (tarefa 6).
- Produces:
  - `type Recurrence = { type: 'rest_days'; restDays: number } | { type: 'weekdays'; weekdays: number[] }`
  - `type SetDraft = { kind: 'warmup' | 'work'; loadGrams: number | null; reps: number | null }`
  - `type RoutineExerciseDraft = { exerciseId: string; exerciseName: string; groupName: string; sets: SetDraft[] }`
  - `type VariationDraft = { exercises: RoutineExerciseDraft[] }`
  - `type RoutineDraft = { name: string; restSeconds: number | null; recurrence: Recurrence; startDate: string; variations: VariationDraft[] }`
  - `variationLabel(routineName: string, index: number, total: number): string`
  - `describeRecurrence(r: Recurrence): string`
  - `validateRoutine(draft: RoutineDraft): { field: string; message: string }[]`
  - `countSets(sets: SetDraft[]): { warmup: number; work: number }`, `describeSets(sets: SetDraft[]): string`
  - `routineGroups(draft: RoutineDraft): string[]`: nomes de grupo sem repetição, na ordem em que aparecem.
  - `summarizeChanges(previous: RoutineDraft | null, next: RoutineDraft): string[]`

- [ ] **Step 1: Testes que falham**

```ts
// recurrence
expect(describeRecurrence({ type: 'rest_days', restDays: 3 })).toBe('a cada 4 dias');
expect(describeRecurrence({ type: 'rest_days', restDays: 0 })).toBe('todo dia');
expect(describeRecurrence({ type: 'weekdays', weekdays: [4] })).toBe('toda quinta');
expect(describeRecurrence({ type: 'weekdays', weekdays: [1, 3, 5] })).toBe('toda seg, qua e sex');
expect(describeRecurrence({ type: 'weekdays', weekdays: [6, 7] })).toBe('todo sáb e dom');
expect(variationLabel('Ficha A', 0, 2)).toBe('A1');
expect(variationLabel('Ficha A', 1, 2)).toBe('A2');
expect(variationLabel('Peito e ombro', 1, 2)).toBe('Peito e ombro 2');
expect(variationLabel('Ficha C', 0, 1)).toBe('C');
expect(describeSets([warmup, work, work, work])).toBe('1 aquec. + 3 trab.');
expect(describeSets([work, work, work])).toBe('3 trab.');
// validate — cada caso devolve exatamente uma mensagem
'' como nome            -> { field: 'name', message: 'Informe o nome da ficha.' }
nenhuma variação        -> { field: 'variations', message: 'A ficha precisa de pelo menos uma variação.' }
variação sem exercício  -> { field: 'variations', message: 'A variação A2 está sem exercícios.' }
exercício sem série     -> { field: 'variations', message: 'Leg press, na variação A1, está sem séries.' }
dias fixos sem dia      -> { field: 'recurrence', message: 'Marque pelo menos um dia da semana.' }
restDays 31             -> { field: 'recurrence', message: 'O descanso deve ficar entre 0 e 30 dias.' }
ficha válida            -> []
// versioning
summarizeChanges(null, draftWith3Exercises)   -> ['Ficha criada com 3 exercícios.']
summarizeChanges(a, a)                        -> []
mudar o nome             -> ['Nome passou de "Ficha A" para "Ficha A pesada".']
descanso 60 -> 90        -> ['Descanso entre séries passou de 1 min para 1 min 30 s.']
descanso null -> 90      -> ['Descanso entre séries definido em 1 min 30 s.']
descanso 90 -> null      -> ['Descanso entre séries removido.']
regra                    -> ['Repetição passou de "a cada 4 dias" para "toda quinta".']
acrescentar variação     -> ['Variação A2 criada.']
tirar variação           -> ['Variação A2 removida.']
acrescentar exercício    -> ['A1: entrou Rosca direta com barra.']
tirar exercício          -> ['A1: saiu Leg press 45°.']
trocar na mesma posição  -> ['A2: Remada unilateral com halter no lugar de Remada curvada com barra.']
3 -> 4 séries de trabalho-> ['A1: Leg press 45° passou de 3 para 4 séries de trabalho.']
1 -> 2 aquecimentos      -> ['A1: Leg press 45° passou de 1 para 2 séries de aquecimento.']
só carga ou reps previstas -> ['A1: previsão de Remada curvada com barra alterada.']
só a ordem               -> ['A1: ordem dos exercícios alterada.']
```

As frases evitam concordância de gênero ("entrou", "saiu", "no lugar de"), porque o nome do exercício pode ser masculino ou feminino.

Run: `pnpm test src/domain/routines`
Expected: FAIL.

- [ ] **Step 2: Implementar**

`variationLabel`: se o nome começa com "Ficha " seguido de um texto de até três caracteres, a sigla é esse texto; senão, é o nome inteiro seguido de espaço. Com uma variação só, devolve a sigla sem número. `summarizeChanges` compara as variações por posição e os exercícios por `exerciseId`.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/domain/routines`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add routine recurrence, validation and change summaries"
```

### Task 10: Repositório de fichas e histórico de versões

**Files:**

- Create: `src/db/repositories/routines.ts`
- Test: `src/db/repositories/routines.test.ts`

**Interfaces:**

- Consumes: tipos e funções da tarefa 9; `ValidationError` (tarefa 7).
- Produces:
  - `type RoutineListItem = { id: string; name: string; variationLabels: string[]; groups: string[]; recurrenceText: string; recurrenceType: 'rest_days' | 'weekdays'; archivedAt: number | null; workoutCount: number }`
  - `listRoutines(db, opts?: { archived?: boolean }): RoutineListItem[]`
  - `getRoutineDraft(db, id): { draft: RoutineDraft; version: number; used: boolean } | null`
  - `saveRoutine(db, input: { id?: string; draft: RoutineDraft }, now?: number): { id: string; version: number; changed: boolean }`
  - `listRoutineVersions(db, id): { version: number; createdAt: number; summary: string[]; isCurrent: boolean }[]`, da mais nova para a mais antiga
  - `getRoutineVersion(db, id, version): RoutineDraft | null`
  - `duplicateRoutine(db, id): { id: string }`: cria `"<nome> (cópia)"` com a versão 1
  - `archiveRoutine(db, id): void`, `unarchiveRoutine(db, id): void`
  - `isRoutineUsed(db, id): boolean`: nesta entrega devolve sempre `false`; a entrega 2 passa a consultar os treinos
  - `deleteRoutine(db, id): void`: lança `ValidationError('routine', 'Esta ficha já foi usada em treinos e só pode ser arquivada.')` quando `isRoutineUsed`

- [ ] **Step 1: Testes que falham**

```ts
it('saves a new routine as version 1 with a creation summary', () => {
  // saveRoutine -> { version: 1, changed: true }; versão 1 com ['Ficha criada com 4 exercícios.']
});
it('rejects an invalid draft with the first validation message', () => {
  // nome vazio -> ValidationError('name', 'Informe o nome da ficha.')
});
it('creates a new version only when something changed', () => {
  // salvar igual -> { version: 1, changed: false }, continua 1 versão
  // mudar descanso -> { version: 2, changed: true }, resumo da tarefa 9
});
it('keeps old versions readable after edits', () => {
  // getRoutineVersion(db, id, 1) devolve o rascunho original mesmo depois da versão 3
});
it('saves nothing when the write fails midway', () => {
  // rascunho com exerciseId inexistente -> lança; listRoutines vazio; nenhuma versão
});
it('lists groups, labels and recurrence text', () => {
  // { variationLabels: ['A1','A2'], groups: ['Quadríceps','Costas','Bíceps'], recurrenceText: 'a cada 4 dias' }
});
it('archives and restores keeping the recurrence', () => {});
it('deletes a routine that was never used, with all its rows', () => {
  // depois de deleteRoutine não sobra linha em variations, exercises, sets nem versions
});
it('duplicates a routine as a separate one', () => { /* editar a cópia não muda a original */ });
it('shows which routines use an exercise', () => {
  // getExercise(db, remadaId).usedIn -> [{ routineName: 'Ficha A', variationLabels: ['A1','A2'] }]
});
```

Run: `pnpm test src/db/repositories/routines.test.ts`
Expected: FAIL.

- [ ] **Step 2: Implementar**

`saveRoutine` valida com `validateRoutine`, calcula `summarizeChanges` contra a versão atual e, havendo mudança, numa única transação: regrava variações, exercícios e séries da ficha, incrementa `currentVersion` e insere a linha de `routineVersions` com o retrato completo do rascunho. `getExercise`, da tarefa 7, passa a preencher `usedIn` a partir dessas tabelas.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/db`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add routine repository with version history"
```

### Task 11: Abas, telas provisórias e configurações

**Files:**

- Modify: `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`
- Create: `app/(tabs)/calendar.tsx`, `app/(tabs)/routines.tsx`, `app/(tabs)/exercises.tsx`, `app/(tabs)/analysis.tsx`, `app/settings.tsx`, `src/features/settings/SettingsScreen.tsx`
- Test: `src/features/settings/SettingsScreen.test.tsx`

**Interfaces:**

- Consumes: componentes da tarefa 4; `getSettings`, `updateSettings`; `listErrors`, `formatErrorLog`; `useToast`.
- Produces: as cinco abas com os rótulos "Hoje", "Calendário", "Fichas", "Exercícios" e "Análises", e os ícones de halter, calendário, prancheta, anilha e gráfico; a rota `/settings`, aberta pelo botão de ajustes no topo de "Hoje".

Tela de referência: `09-analises-e-configuracoes` (quarta tela) e `01-comecar-treino` (barra de abas).

- [ ] **Step 1: Teste que falha**

```tsx
it('shows the current values', () => {
  // "Tempo por série" 1 min; "Descanso padrão" 2 min; "Passo da carga" 2,5 kg; "Versão do app" 0.1.0
});
it('changes the load step', () => { /* escolher 1 kg -> updateSettings({ loadStepGrams: 1000 }) */ });
it('copies the error log', () => {
  // pressionar "Registro de erros" -> área de transferência recebe formatErrorLog(listErrors(db))
  // e aparece o toast "Registro copiado"
});
it('says there is no backup yet', () => {
  // texto: "Seus dados ficam só neste aparelho. Ainda não há backup: se o celular for
  // perdido ou restaurado, o histórico vai junto."
});
```

Run: `pnpm test src/features/settings`
Expected: FAIL.

- [ ] **Step 2: Implementar**

Opções de "Tempo por série": 30 s, 45 s, 1 min, 1 min 30 s, 2 min. De "Descanso padrão": 1 min, 1 min 30 s, 2 min, 2 min 30 s, 3 min. De "Passo da carga": 0,5 kg, 1 kg, 2 kg, 2,5 kg, 5 kg. As telas "Hoje", "Calendário" e "Análises" mostram o título e a frase "Chega numa próxima entrega."

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test && pnpm typecheck`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add tab navigation and settings screen"
```

### Task 12: Área de exercícios

**Files:**

- Create: `src/features/exercises/ExerciseListScreen.tsx`, `ExerciseFormScreen.tsx`, `ArchivedExercisesScreen.tsx`, `useExercises.ts`
- Modify: `app/(tabs)/exercises.tsx`; create `app/exercises/new.tsx`, `app/exercises/[id].tsx`, `app/exercises/archived.tsx`
- Test: `src/features/exercises/ExerciseListScreen.test.tsx`, `ExerciseFormScreen.test.tsx`

**Interfaces:**

- Consumes: repositórios da tarefa 7; `matchRanges`, `matchesQuery`; componentes da tarefa 4; `useToast`, `reportError`.
- Produces: `useExercises(opts?): { items: ExerciseListItem[]; reload(): void }`; as rotas `/exercises/new`, `/exercises/[id]`, `/exercises/archived`.

Telas de referência: `07-exercicios` (primeira e terceira telas) e `08-grupo-muscular-novo`. A evolução do exercício, segunda tela de `07`, pertence à entrega 4: nesta entrega, tocar num exercício abre o cadastro.

- [ ] **Step 1: Testes que falham**

```tsx
// lista
it('shows every exercise with its group tag', () => { /* "Voador" com a tag "Peito" */ });
it('filters while typing, ignoring accents', () => { /* digitar "triceps" -> só os de tríceps */ });
it('filters by muscle group chip', () => { /* tocar "Costas" -> 13 exercícios */ });
it('shows a message when nothing matches', () => { /* "Nenhum exercício encontrado" */ });
// formulário
it('requires a name', () => { /* salvar vazio -> "Informe o nome do exercício." */ });
it('shows the 13 groups plus "Outro"', () => {});
it('asks for the new group name when "Outro" is chosen', () => {
  // tocar "Outro" -> aparece o campo; salvar sem preencher -> "Informe o nome do grupo."
});
it('saves and goes back with a toast', () => { /* toast "Exercício salvo" */ });
it('asks before leaving with unsaved changes', () => {
  // mudar o nome e tocar em voltar -> diálogo "Sair sem salvar?" com "Sair" e "Continuar editando"
});
it('archives from the menu with an undo toast', () => {
  // menu de três pontos -> "Arquivar" -> toast "Exercício arquivado" com "Desfazer"
});
it('shows where the exercise is used', () => { /* "Usado em Ficha A (variações A1 e A2)" */ });
```

Run: `pnpm test src/features/exercises`
Expected: FAIL.

- [ ] **Step 2: Implementar as três telas**

"Salvar" no topo, à direita, ao lado do menu de três pontos. O filtro de grupos é uma faixa horizontal que rola, com "Todos" primeiro. No fim da lista, a linha "Exercícios arquivados (N)" abre a lista de arquivados, cada um com "Reativar". Toda chamada a repositório fica dentro de `try`, com `ValidationError` mostrada no campo e qualquer outro erro enviado a `reportError`.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/features/exercises && pnpm typecheck`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add exercise list, form and archived screens"
```

### Task 13: Seletor de exercício com busca

**Files:**

- Create: `src/features/exercises/ExercisePickerScreen.tsx`, `src/features/exercises/pickerResult.ts`, `app/pick-exercise.tsx`
- Test: `src/features/exercises/ExercisePickerScreen.test.tsx`

**Interfaces:**

- Consumes: `useExercises`, `matchRanges`, `ExerciseFormScreen` (tarefa 12).
- Produces:
  - rota `/pick-exercise` com os parâmetros `mode: 'multiple' | 'single'` e `exclude` (ids separados por vírgula)
  - `usePickerResult(onPick: (ids: string[]) => void): { open(params: { mode: 'multiple' | 'single'; exclude: string[] }): void }`, que entrega os ids escolhidos à tela que abriu o seletor.

Tela de referência: `12-adicionar-exercicio`.

- [ ] **Step 1: Testes que falham**

```tsx
it('focuses the search field on open', () => {});
it('highlights the matching part of each name', () => { /* digitar "rem" -> "Rem" em colors.accent */ });
it('adds several exercises at once', () => {
  // marcar dois -> botão "Adicionar 2 exercícios" -> onPick com os dois ids, na ordem marcada
});
it('uses the singular for one', () => { /* "Adicionar 1 exercício" */ });
it('disables exercises already in the routine', () => { /* id em exclude -> "já está nesta ficha", sem marcador */ });
it('offers to create the exercise when nothing matches', () => {
  // digitar "puxada invertida" -> botão 'Criar "Puxada invertida"' abre o cadastro com o nome preenchido
});
it('returns right away in single mode', () => { /* tocar num exercício -> onPick([id]) e fecha */ });
```

Run: `pnpm test src/features/exercises/ExercisePickerScreen.test.tsx`
Expected: FAIL.

- [ ] **Step 2: Implementar**

O botão de adicionar fica fixo no rodapé, separado da lista por uma linha. O nome proposto ao criar tem a primeira letra em maiúscula. Um exercício criado a partir do seletor volta já marcado.

- [ ] **Step 3: Rodar e commit**

Run: `pnpm test src/features/exercises`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add exercise picker with search and inline creation"
```

### Task 14: Área de fichas

**Files:**

- Create: `src/features/routines/RoutineListScreen.tsx`, `RoutineEditorScreen.tsx`, `PlannedSetsScreen.tsx`, `RoutineHistoryScreen.tsx`, `ArchivedRoutinesScreen.tsx`, `useRoutineEditor.ts`
- Modify: `app/(tabs)/routines.tsx`; create `app/routines/new.tsx`, `app/routines/[id]/index.tsx`, `app/routines/[id]/exercise/[itemId].tsx`, `app/routines/[id]/history.tsx`, `app/routines/archived.tsx`
- Test: `src/features/routines/useRoutineEditor.test.ts`, `RoutineListScreen.test.tsx`, `RoutineEditorScreen.test.tsx`, `PlannedSetsScreen.test.tsx`

**Interfaces:**

- Consumes: repositório da tarefa 10; regras da tarefa 9; `usePickerResult` (tarefa 13); `parseLoad`, `formatLoad`, `formatSeconds`.
- Produces: `useRoutineEditor(id?: string)`, que guarda o rascunho da ficha enquanto o usuário navega entre a edição e as séries previstas, com as operações: `setName`, `setRestSeconds`, `setRecurrence`, `setStartDate`, `selectVariation`, `duplicateVariation`, `removeVariation`, `addExercises(ids)`, `replaceExercise(index, id)`, `removeExercise(index)`, `moveExercise(from, to)`, `addSet(exerciseIndex, kind)`, `updateSet`, `removeSet`, `dirty: boolean`, `save()`.

Telas de referência: `05-fichas` (as quatro telas) e `06-arquivar-ficha`.

- [ ] **Step 1: Testes que falham**

```ts
// useRoutineEditor
it('starts a new routine with one empty variation and rest_days 3', () => {});
it('duplicates the current variation as the next one', () => { /* A1 com 4 exercícios -> A2 igual, selecionada */ });
it('adds a warm-up after the last warm-up and a work set at the end', () => {
  // [warmup, work, work] + warmup -> [warmup, warmup, work, work]; + work -> [..., work]
});
it('marks the draft dirty only after a real change', () => {});
it('moves an exercise', () => { /* moveExercise(0, 2) */ });
```

```tsx
// RoutineListScreen
it('shows variations, groups and the recurrence as defined', () => {
  // "Ficha A": A1, A2; Quadríceps, Costas, Bíceps; "a cada 4 dias"
});
it('uses the repeat icon for rest days and the calendar icon for weekdays', () => {});
it('does not show when the routine falls next', () => { /* sem "hoje" nem "terça" no card */ });
it('links to archived routines with their count', () => { /* "Fichas arquivadas (2)" */ });
// RoutineEditorScreen
it('shows the rest stepper text', () => { /* "3 dias de descanso" e "volta sempre no 4º dia" */ });
it('switches to weekdays and toggles days', () => {});
it('shows each exercise with its group tag and set summary', () => { /* "Leg press 45°", "Quadríceps", "1 aquec. + 3 trab." */ });
it('shows the validation message and does not save', () => { /* ficha sem nome -> "Informe o nome da ficha." */ });
it('saves from the top bar and shows a toast', () => { /* toast "Ficha salva" */ });
it('says nothing changed when saving an untouched routine', () => { /* toast "Nada mudou" e nenhuma versão nova */ });
it('asks before leaving with unsaved changes', () => {});
it('shows "Excluir ficha" only for a routine never used', () => {
  // used false -> menu com Histórico de alterações, Duplicar ficha, Arquivar ficha, Excluir ficha
  // used true  -> sem "Excluir ficha"
});
it('confirms before deleting', () => {
  // diálogo: "Excluir a ficha Ficha C? Isso não pode ser desfeito." com "Excluir" e "Cancelar"
});
it('archives with an undo toast', () => { /* toast "Ficha C arquivada" com "Desfazer" */ });
// PlannedSetsScreen
it('numbers warm-up and work sets separately', () => { /* "Aquecimento 1", "Trabalho 1", "Trabalho 2" */ });
it('accepts load with a comma', () => { /* digitar "62,5" -> rascunho com 62500 */ });
it('leaves the forecast empty when the field is cleared', () => { /* loadGrams null */ });
it('keeps "Tirar da ficha" away from "Pronto"', () => {
  // "Tirar da ficha" é renderizado antes da lista de séries; "Pronto" é o último elemento da tela
});
```

Run: `pnpm test src/features/routines`
Expected: FAIL.

- [ ] **Step 2: Implementar `useRoutineEditor` e a lista**

O rascunho vive num provedor de contexto montado no `_layout` de `app/routines/[id]/`, para que a edição e as séries previstas enxerguem o mesmo estado.

- [ ] **Step 3: Implementar o editor**

Campos, de cima para baixo: nome e descanso entre séries lado a lado; "Quando ela se repete" com `Segmented` ("Descanso em dias" e "Dias da semana"), seguido do `Stepper` de 0 a 30 ou de sete botões de dia (seg a dom); "Começa em", com a data, só enquanto `used` for falso; abas de variação com o botão de duplicar; a lista de exercícios, que pode ser reordenada arrastando; e "Adicionar exercício" no fim, com contorno amarelo contínuo, que abre o seletor em modo `multiple` com `exclude` igual aos ids da variação. "Salvar" e o menu de três pontos ficam no topo. Opções de descanso entre séries: "não definido", 30 s, 45 s, 1 min, 1 min 30 s, 2 min, 2 min 30 s, 3 min. Para reordenar, usar `react-native-draggable-flatlist`; se ela não funcionar na arquitetura nova do SDK 58, implementar o arraste com Reanimated e Gesture Handler.

- [ ] **Step 4: Implementar séries previstas, histórico e arquivadas**

Séries previstas: título com o nome do exercício e a tag do grupo; logo abaixo, "Trocar exercício" (seletor em modo `single`) e "Tirar da ficha"; a lista de séries com o marcador azul ou amarelo, carga e repetições opcionais e um X para remover; os botões "Aquecimento" e "Trabalho" para acrescentar; e "Pronto" no rodapé. Histórico: versões da mais nova para a mais antiga, com data e hora em `dd/mm/aaaa, hh:mm`, as frases do resumo, a marca "atual" na primeira, e a nota "Os treinos antigos continuam mostrando a ficha como ela era no dia em que foram feitos." Tocar numa versão mostra a ficha daquele momento, só para leitura. Arquivadas: nome, grupos, "Arquivada em dd/mm/aaaa. N treinos feitos com ela." e "Reativar".

- [ ] **Step 5: Rodar e commit**

Run: `pnpm test && pnpm typecheck && pnpm lint`
Expected: PASS.

```bash
git add -A && git commit -m "feat: add routine list, editor, planned sets, history and archive"
git push
```

### Task 15: Gerar o APK e instalar no S23 por Wi-Fi

**Files:**

- Create: `plugins/withReleaseSigning.js`, `scripts/build-apk.sh`, `scripts/install-apk.sh`
- Modify: `app.json` (registrar o plugin), `README.md` (como compilar e instalar)
- Test: `plugins/withReleaseSigning.test.js`

**Interfaces:**

- Consumes: ambiente da tarefa 1.
- Produces: `scripts/build-apk.sh`, que gera `dist/fit-track-<versão>.apk` assinado; `scripts/install-apk.sh <ip:porta>`, que instala no aparelho pela depuração sem fio.

Esta tarefa precisa do usuário em dois momentos: para ligar a depuração sem fio no celular e ditar o código de pareamento, e para conferir o app no aparelho.

- [ ] **Step 1: Teste do plugin que falha**

```js
it('adds a release signing config that reads from Gradle properties', () => {
  const out = applyReleaseSigning(sampleBuildGradle);
  expect(out).toContain("storeFile file(FITTRACK_UPLOAD_STORE_FILE)");
  expect(out).toContain("keyAlias FITTRACK_UPLOAD_KEY_ALIAS");
  expect(out).toMatch(/buildTypes\s*{[\s\S]*release\s*{[\s\S]*signingConfig signingConfigs\.release/);
});
it('is idempotent', () => { /* aplicar duas vezes dá o mesmo texto */ });
it('falls back to the debug signature when the properties are missing', () => {
  // o trecho gerado testa project.hasProperty('FITTRACK_UPLOAD_STORE_FILE') antes de usar a assinatura
});
```

Run: `pnpm test plugins`
Expected: FAIL.

- [ ] **Step 2: Implementar o plugin**

Exporta `applyReleaseSigning(buildGradle: string): string` e um plugin de configuração do Expo que a aplica a `android/app/build.gradle`. O fallback para a assinatura de depuração existe para que a integração contínua e outras pessoas consigam compilar sem a chave do usuário.

- [ ] **Step 3: Criar a chave de assinatura, fora do repositório**

Gerar com `keytool` uma chave RSA de 2048 bits, com validade de 10000 dias, em `~/.fit-track/fit-track-release.keystore`, com senha aleatória. Gravar `FITTRACK_UPLOAD_STORE_FILE`, `FITTRACK_UPLOAD_KEY_ALIAS`, `FITTRACK_UPLOAD_STORE_PASSWORD` e `FITTRACK_UPLOAD_KEY_PASSWORD` em `~/.gradle/gradle.properties`, com permissão 600. Avisar o usuário, em uma frase, de que perder esse arquivo impede atualizar o app sem desinstalar, e de que desinstalar apaga os dados.

- [ ] **Step 4: Scripts de compilação e instalação**

`build-apk.sh`: roda `scripts/check-env.sh`, `pnpm install --frozen-lockfile`, `npx expo prebuild --platform android --clean`, `./gradlew app:assembleRelease` dentro de `android/`, e copia o APK para `dist/fit-track-<versão do app.json>.apk`. `install-apk.sh`: recebe `ip:porta`, roda `adb connect`, `adb install -r` no APK mais recente de `dist/`, e abre o app com `adb shell monkey -p io.github.pleaobraga.fittrack 1`.

- [ ] **Step 5: Compilar**

Run: `bash scripts/build-apk.sh`
Expected: termina com `BUILD SUCCESSFUL` e existe `dist/fit-track-0.1.0.apk`.

Run: `$ANDROID_HOME/build-tools/*/apksigner verify --print-certs dist/fit-track-0.1.0.apk`
Expected: mostra o certificado da chave criada no passo 3, não o de depuração.

- [ ] **Step 6: Parear e instalar**

Pedir ao usuário para abrir, no S23, Configurações, Opções do desenvolvedor, Depuração sem fio, "Parear dispositivo com código de pareamento", e informar o endereço, a porta e o código. Rodar `adb pair <ip:porta de pareamento> <código>` e depois `bash scripts/install-apk.sh <ip:porta de conexão>`.

Expected: `adb devices` lista o aparelho como `device`, a instalação termina com `Success` e o app abre.

- [ ] **Step 7: Conferência no aparelho**

Com o usuário, percorrer no S23 e marcar cada item:

- o ícone aparece na tela inicial como no desenho, e o app abre em fundo preto;
- as cinco abas aparecem com os ícones certos;
- "Exercícios" lista os 90, a busca por "rem" filtra, e o filtro "Costas" mostra 13;
- cria-se um exercício com um grupo novo por "Outro", e ele aparece na lista com a tag;
- cria-se a "Ficha A" com duas variações, exercícios e séries; o card mostra grupos e "a cada 4 dias";
- editar a ficha e salvar cria a versão 2, visível no histórico;
- arquivar e desfazer funcionam, e a ficha arquivada pode ser reativada;
- fechar o app e reabrir mantém tudo;
- com o celular em modo avião, tudo continua funcionando.

- [ ] **Step 8: Documentar e publicar**

Acrescentar ao `README.md` as seções "Como compilar" e "Como instalar por Wi-Fi", com os dois scripts.

```bash
git add -A && git commit -m "build: add signed release APK build and Wi-Fi install scripts"
git push
git tag v0.1.0 && git push --tags
```
