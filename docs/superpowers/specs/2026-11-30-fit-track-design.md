# fit-track — desenho do app Android (projeto 1 de 2)

Data: 30/11/2026 · Situação: desenho concluído; o usuário pediu o início da construção

O fit-track são dois projetos, nesta ordem: o app Android, descrito aqui, e um sistema web para ver os dados no desktop, resumido na seção 8 e que terá o seu próprio desenho.

Como ler: cada regra termina com **(decidido)**, quando foi dita ou confirmada pelo usuário na conversa, ou **(proposta)**, quando foi uma escolha do autor deste documento que o usuário ainda não confirmou explicitamente. Propostas podem mudar na revisão; decididos não devem ser reabertos.

## 1. O que é e por quê

O fit-track é um aplicativo pessoal para registrar treinos de musculação e acompanhar a evolução de carga e repetições de cada exercício.

Quem usa é uma pessoa só, o próprio dono do projeto. Hoje ela não registra os treinos em lugar nenhum, então não há dados antigos nem hábito anterior a preservar. O uso principal acontece no celular, dentro da academia, entre uma série e outra. O celular é um Samsung Galaxy S23 (Android).

O app tem três papéis:

1. **Dizer o que treinar hoje**, a partir de fichas pré-cadastradas e de regras de repetição.
2. **Registrar o que foi feito**, série a série, com liberdade para mudar o treino no dia.
3. **Mostrar a evolução** por exercício e o histórico de treinos e de fichas.

## 2. Objetivos, o que fica de fora e o que seria fracasso

### Objetivos

- Cadastrar exercícios uma única vez e reutilizá-los em qualquer ficha. (decidido)
- Cadastrar fichas de treino com variações (A1, A2). (decidido)
- Registrar o treino do dia com séries de aquecimento e séries de trabalho, cada uma com carga e repetições. (decidido)
- Alterar o treino só naquele dia: pular exercício, trocar exercício, fazer outra ficha. (decidido)
- Calcular o trabalho (carga × repetições) e estimar a duração do treino antes de começar. (decidido)
- Planejar os treinos por regras de cada ficha e mostrar feito e planejado em visões de dia, semana e mês. (decidido)
- Manter histórico de treinos e histórico de alterações das fichas. (decidido)
- Interface inteira em português do Brasil. (decidido)

### Fica de fora da primeira versão

- Login, contas, vários usuários, qualquer recurso social. (decidido: um usuário só)
- Qualquer coisa na nuvem ou em serviço pago. Vale para sempre, não só para esta versão. (decidido)
- Sistema web para o desktop e sincronização com o celular. É o projeto 2; ver seção 8. (decidido)
- Backup. Entra com o projeto 2: o sistema web gera o arquivo de backup e o app passa a ler esse arquivo. (decidido; ver o risco na seção 3)
- Integração com relógio ou com o Garmin Connect. Avaliada e descartada pelo usuário, porque o Garmin não exporta todos os dados necessários. (decidido)
- Dieta, peso corporal, medidas. (proposta)
- Cardio e exercícios medidos por distância. (proposta)
- Exercícios medidos por tempo, como a prancha. O usuário precisa deles (pedido em 30/11/2026), mas decidiu deixar para depois que o app estiver pronto, para pensar com calma em como exibir e aprovar as telas antes. Ver a nota em 5.1. (decidido)
- Estudar a possibilidade de trazer dados do Garmin para o app. O usuário pediu em 01/12/2026 para deixar anotado e ver depois; segundo ele, a Garmin lançou em outubro de 2026 uma API para isso (a conferir quando o estudo for feito). Pontos a pesar nessa hora: hoje o app é inteiramente local, sem rede e sem conta; uma integração exigiria acesso à internet, autenticação na Garmin e guardar credenciais fora do repositório, que é público. (decidido: estudar depois)
- Uma rodada de cores depois do app pronto. O usuário pediu em 01/12/2026 para deixar anotado: quer mexer nas cores de alguns elementos e deixar o app "um pouco mais vivo, sem ser carnaval". Ele ainda não disse quais elementos; a rodada é feita com telas lado a lado, como a primeira, e só muda o conjunto de cores de `src/theme/tokens.ts`. (decidido: fazer depois)
- Nome próprio para cada variação de ficha, no lugar do rótulo automático (A1, A2). O usuário quer (pedido em 30/11/2026) e decidiu deixar para depois. Ver a nota em 5.2. (decidido)
- Vídeos, imagens ou instruções de execução. (proposta)
- Cronômetro de descanso durante o treino. O tempo de descanso serve apenas para a estimativa de duração. (proposta)
- Restaurar uma versão antiga de ficha. O histórico é só para consulta. (proposta)

### Seria fracasso, mesmo funcionando

- Registrar uma série dar mais trabalho do que anotar num papel. O caso comum (repetir os valores da última vez) deve custar um toque.
- Perder uma série já registrada, por fechar o app, bloquear a tela ou ficar sem sinal.
- Uma edição de ficha ou uma mudança de regra alterar o que aparece em treinos já feitos.

## 3. Restrições

- App Android, construído com Expo. (decidido)
- Aparelho de referência: Samsung Galaxy S23. As telas são desenhadas e testadas para ele. (decidido) Não é preciso atender iOS nem tablets. (proposta)
- Tudo local: banco de dados no próprio celular, nada na nuvem, nenhum serviço pago. O app funciona inteiro sem internet. (decidido)
- Instalado direto no celular do usuário, sem loja de aplicativos. (proposta)
- Um usuário, um aparelho. Não há servidor nem login. (decidido)
- Pasta do projeto vazia: não há código, dados ou convenções anteriores.
- **Risco conhecido:** até o projeto 2 ficar pronto, os dados existem só no celular. Perder, trocar ou restaurar o aparelho nesse intervalo apaga o histórico. O usuário decidiu que o backup vem depois, junto com o sistema web.
- Unidade de carga: quilogramas, com decimais (12,5 kg). Números e datas no formato brasileiro. (proposta)

## 4. Caminhos considerados

**1. App Android com Expo, dados no próprio celular.** App instalado no aparelho, com banco de dados local, funcionando sem internet. Sem servidor e sem login. Custo: os dados existem só naquele aparelho até existir backup ou o projeto 2. **Escolhido pelo usuário.** (decidido)

**2. App web instalável (PWA), dados no navegador do celular.** Foi a recomendação inicial do autor, por ser o mais rápido de construir. O usuário preferiu um app Android.

**3. Dados na nuvem.** Daria backup automático e acesso por mais de um aparelho. Recusado pelo usuário: nada na nuvem e nenhum serviço pago. (decidido)

Consequências do caminho 1:

- **Tecnologia.** Expo (React Native) com TypeScript e banco SQLite no aparelho. (Expo: decidido; o resto: proposta)
- **Preparado para o projeto 2.** Registros com identificador único gerado no aparelho, datas de criação e alteração, e arquivamento no lugar de exclusão definitiva, para que os dados possam ser copiados para o computador sem refazer o app. (proposta)
- **Geração do app.** O instalador (APK) deve poder ser gerado sem serviço pago. (decidido: nenhum serviço pago)

## 5. Como o app se comporta

### 5.1 Exercícios

- Cadastro único com nome e grupo muscular. O grupo muscular é obrigatório, porque alimenta os cards das fichas. (decidido)
- O app já vem com uma lista de exercícios pré-carregada, escolhida pelo usuário (anexo A). Eles se comportam como qualquer outro: podem ser editados ou arquivados. (decidido; lista ainda a receber)
- Grupos musculares que vêm com o app: Peito, Costas, Ombros, Trapézio, Bíceps, Tríceps, Antebraço, Quadríceps, Posterior de coxa, Glúteos, Panturrilha, Abdômen e Lombar. O usuário pediu que "Pernas" fosse dividido em Quadríceps e Posterior de coxa. (decidido)
- **Para depois do app pronto:** exercício medido por tempo em vez de repetições. É o caso da prancha, o único exercício assim que o usuário faz hoje: o que se registra em cada série é quanto tempo ele aguentou, em segundos (por exemplo, 50 s). (necessidade: decidido em 30/11/2026)
  - Nada disso é implementado nas quatro entregas. Ficam em aberto, para desenhar e aprovar em tela: como marcar o exercício no cadastro, como aparece a previsão na ficha, como se registra o tempo no treino e como a evolução aparece nas análises.
  - Até lá, a prancha não entra na lista pré-carregada.
- No cadastro, o grupo muscular é escolhido dessa lista. Ao escolher "Outro", o usuário digita o nome de um grupo novo. (decidido)
  - O grupo é criado ao salvar o exercício e passa a aparecer na lista de opções, nas tags, nos cards das fichas e no filtro da lista de exercícios. (proposta)
  - Um nome igual ao de um grupo existente, sem diferenciar maiúsculas e acentos, usa o grupo existente em vez de criar outro. (proposta)
  - Um grupo criado pelo usuário some da lista quando nenhum exercício o usa mais. Os grupos que vêm com o app são fixos. (proposta)
- Onde um exercício aparece, ele traz uma tag com o grupo muscular que trabalha: ao lado do nome nas listas e ao lado do título na tela do exercício. Na tela de registrar série e no resumo do treino, a tag fica no canto direito da linha; o usuário viu essa posição e preferiu mantê-la. (decidido)
- O mesmo exercício pode estar em várias fichas e variações. (decidido)
- O histórico pertence ao exercício, não à ficha: tudo o que foi feito de "Agachamento livre" entra na mesma linha de evolução, venha de onde vier. (proposta)
- Exercício já usado em algum treino não pode ser excluído, apenas arquivado. Arquivado, some das listas de escolha e continua no histórico. (proposta)

### 5.2 Fichas e variações

Uma ficha (A, B, C…) tem:

- **Nome.** (decidido)
- **Uma ou mais variações** (A1, A2…). Cada variação tem a sua lista completa de exercícios, na ordem em que serão feitos. Uma variação nova nasce por "duplicar" outra, e depois é editada. Variações não compartilham nada entre si: mudar um exercício comum exige mudar em cada uma. (variações: decidido; listas independentes: proposta)
  - **Para depois:** o usuário quer poder mudar o nome de cada variação, em vez de ficar só com o rótulo automático (A1, A2). Pedido em 30/11/2026, com a decisão de fazer depois. Ficam em aberto, para desenhar e aprovar em tela: onde se edita o nome, o que aparece nas abas, nos cards e no título do treino, e o que acontece com os treinos já feitos. Até lá, o rótulo continua automático. Cada treino já guarda o rótulo da variação como texto, para que uma mudança de nome não altere os treinos antigos. (necessidade: decidido)
- **Séries planejadas por exercício.** Cada série é de aquecimento ou de trabalho, com carga e repetições previstas opcionais. (dois tipos de série: decidido; previsão opcional: proposta)
  - Um exercício adicionado à ficha nasce com 2 séries de trabalho, sem carga nem repetições previstas. O número de séries é de cada exercício: o usuário acrescenta ou tira séries conforme o caso (alguns exercícios terão 3, outros 1). (decidido)
- **Tempo de descanso entre séries**, opcional, um valor único para a ficha inteira. Não existe descanso por exercício nem por série. (decidido)
- **Regra de repetição**, uma de duas:
  - *Descanso de N dias:* a ficha volta N+1 dias depois de feita. Com 3 dias de descanso, volta sempre no 4º dia. (decidido)
  - *Dias fixos da semana:* a ficha acontece nos dias marcados. (decidido)
- Na lista de fichas, cada ficha mostra a regra de repetição do jeito que foi definida ("a cada 4 dias", "toda terça"), e não o próximo dia em que ela cai (hoje, amanhã). O próximo dia é assunto do calendário e da tela inicial. (decidido) O ícone acompanha o tipo de regra: setas de repetição para descanso em dias, calendário para dias fixos da semana. (decidido)
- **Data de início**, de onde a regra começa a contar enquanto a ficha nunca foi feita. (proposta)
- **Ativa ou arquivada.** Arquivada, sai do planejamento e fica no histórico. (proposta)
  - Arquiva-se pelo menu de três pontos no topo da edição da ficha, que também traz "Histórico de alterações" e "Duplicar ficha". (proposta)
  - Arquivar não pede confirmação: um toast confirma e oferece "Desfazer" por alguns segundos.
  - As arquivadas ficam numa lista própria, aberta pelo fim da lista de fichas, cada uma com "Reativar". Reativada, a ficha volta à lista e ao planejamento com a regra de repetição que tinha.
  - Uma ficha arquivada pode ser consultada, mas não editada.
  - Uma ficha que nunca foi usada em nenhum treino pode ser excluída de vez. (decidido) O menu de três pontos mostra "Excluir ficha" só nesse caso, e a exclusão pede confirmação, porque não tem volta. Uma ficha que já foi usada só pode ser arquivada, porque os treinos antigos dependem dela. (proposta)

A cada vez que a ficha é feita, o app alterna a variação: A1, depois A2, depois A1. A próxima é sempre a seguinte à usada no último treino concluído daquela ficha. No dia, o usuário pode escolher outra variação. (alternância: proposta)

### 5.3 Histórico de alterações de ficha

- Cada vez que uma ficha é salva com mudanças, o app guarda uma nova versão: número, data e hora, e o conteúdo inteiro da ficha naquele momento (nome, variações, exercícios, séries, descanso, regra). (histórico: decidido; formato: proposta)
- A tela de histórico lista as versões da mais nova para a mais antiga, com um resumo legível do que mudou. Exemplo: "A1: Leg press removido", "A2: Remada curvada de 3 para 4 séries de trabalho". (proposta)
- Cada treino guarda de qual versão e variação partiu. Editar a ficha nunca altera um treino já feito. (proposta)

### 5.4 Planejamento: o que treinar em cada dia

O planejamento não é gravado. Ele é calculado na hora, para o período que está na tela, a partir das regras das fichas e do que foi realmente feito. (decidido: calcular só o período visível)

#### Vencimento de cada ficha

- Ficha com *descanso de N dias*: vence na data do último treino concluído dela + N + 1. Se nunca foi feita, vence na data de início. O descanso conta sempre a partir do dia em que o treino foi feito de verdade, não do dia em que estava planejado. (decidido)
- Ficha com *dias fixos*: vence em cada dia da semana marcado, a partir da data de início, somado ao atraso da semana (ver "Falta", abaixo). Sem faltas, o atraso é zero e a ficha cai exatamente nos dias marcados.

#### Regra do dia

Cada dia tem no máximo um treino planejado. (decidido) Para decidir qual: (proposta)

1. Entre todas as fichas vencidas, de qualquer regra, entra a que venceu há mais tempo. Em empate, a que vem primeiro na lista de fichas.
2. As demais vencidas continuam pendentes e disputam o dia seguinte.

Para projetar os dias à frente, o app simula um dia de cada vez, a partir de hoje, supondo que o treino planejado de cada dia será feito.

Exemplo. Ficha A e ficha B, ambas com descanso de 3 dias; A começa na segunda, B na terça:

```text
Seg  Ter  Qua  Qui  Sex  Sáb  Dom  Seg  Ter  Qua
A    B    —    —    A    B    —    —    A    B
```

#### Falta ("Não fui")

- Todo dia com treino planejado tem a ação "Não fui". O dia fica registrado como falta. (decidido)
- Depois de uma falta, tudo anda um dia: a ficha que faltou vira a planejada do dia seguinte e as outras se deslocam atrás dela, mantendo a ordem. (decidido) Isso sai da regra do dia sem tratamento especial:

```text
planejado   Sex A   Sáb B   Dom —   Seg —   Ter A   Qua B
faltou sex  Sex ✗   Sáb A   Dom B   Seg —   Ter —   Qua A   Qui B
```

- Um dia passado que tinha treino planejado e ficou sem registro é marcado como falta automaticamente, na próxima vez que o app for aberto. (proposta)
- Uma falta pode ser desfeita, e um treino pode ser lançado depois em uma data passada. Nos dois casos o planejamento para frente se recalcula. (proposta)
- Ficha de dias fixos também anda depois de uma falta: o treino que faltou não é perdido, e a semana inteira se desloca um dia, mantendo os intervalos entre os treinos. (decidido)

```text
A na segunda, B na quarta, C na sexta; faltou na segunda

planejado   Seg A   Ter —   Qua B   Qui —   Sex C   Sáb —   | Seg A
depois      Seg ✗   Ter A   Qua —   Qui B   Sex —   Sáb C   | Seg A
```

  Como isso funciona: (proposta)

  - Cada falta num dia que tinha um treino de dias fixos soma um dia de atraso. O atraso vale para todos os treinos de dias fixos dali até o fim da semana: o que faltou e os seguintes passam para um dia depois.
  - Os dias de descanso no meio da semana não absorvem o atraso; é isso que mantém os intervalos.
  - Na segunda-feira seguinte, o atraso volta a zero e a semana recomeça nos dias marcados, como no exemplo acima.
  - Se os treinos deslocados não couberem até domingo, os que sobraram ocupam os primeiros dias da semana seguinte, e essa semana começa com tantos dias de atraso quantos treinos sobraram. O atraso só zera na primeira segunda-feira em que nada tiver sobrado.
  - Uma ficha com vários dias marcados na semana tem um treino para cada dia marcado; todos se deslocam juntos, e um treino novo nunca toma o lugar de outro que ainda está pendente. (proposta, da revisão da entrega 3)
  - Dos treinos que sobram de uma semana para a outra, fica no máximo um por ficha. E se a semana inteira passou sem nenhum treino feito, nada sobra para a seguinte: ela recomeça nos dias marcados, sem atraso. Assim um período parado não vira uma fila de treinos atrasados. (proposta, da revisão da entrega 3)

```text
Treinos de segunda a sábado; faltou na segunda e na terça

planejado   Seg A   Ter B   Qua C   Qui D   Sex E   Sáb F   Dom —   | Seg A   Ter B
depois      Seg ✗   Ter ✗   Qua A   Qui B   Sex C   Sáb D   Dom E   | Seg F   Ter A
```

  - Quando há fichas de dias fixos e fichas de descanso em dias no mesmo calendário, vale a regra do dia: um treino por dia, primeiro o que venceu há mais tempo.

#### Mudar o treino do dia

- Em qualquer dia o usuário pode fazer outra ficha no lugar da planejada, ou treinar num dia sem nada planejado. (decidido)
- Só pode haver um treino por dia. (decidido em 01/12/2026: "só pode fazer um treino por dia") Depois que existe um treino no dia, em andamento, concluído ou não concluído, o app não deixa iniciar outro nem lançar outro naquela data; continuar o treino não concluído do próprio dia continua possível, e excluir o treino libera o dia. (proposta nos detalhes)
- Vale a mesma regra: o descanso da ficha feita conta a partir de hoje, e a que ficou para trás continua vencida e vira a planejada do dia seguinte. (proposta)

#### Calendário

- Três visões: dia, semana e mês. Mostram o que foi feito, as faltas e o que está planejado. (decidido)
- Em cada dia com treino feito aparece quanto tempo ele durou. (decidido)
- Cada dia com treino traz a letra da ficha numa marca, com o mesmo código das anilhas: cheia para treino feito, contorno cinza para planejado, contorno amarelo para não concluído e contorno vermelho para falta. (proposta)
- O calendário tem borda por fora e linhas por dentro, separando cada dia, na grade do mês e na lista da semana. (decidido)
- A visão de semana é uma lista, uma linha por dia; a de mês é uma grade; a de dia mostra o treino daquele dia com início, fim, duração real e prevista, e as séries de cada exercício. (proposta)
- A semana aparece sempre inteira, mesmo atravessando dois meses, e o mês mostra semanas completas, com os dias do mês vizinho. (decidido)
- Dias passados mostram apenas registros (treino feito ou falta). Dias de hoje em diante mostram a projeção.
- Só é obrigatório calcular a semana e o mês atuais. Navegar para períodos futuros usa o mesmo cálculo e pode ser oferecido ou limitado, a critério de quem construir. (decidido: não precisa calcular tudo de uma vez)
- A semana começa na segunda-feira. (proposta)

### 5.5 O treino do dia

- Tela "Começar treino": lista as fichas para o usuário escolher qual vai fazer no dia. A ficha programada aparece primeiro, em destaque, e as demais vêm em seguida. (decidido) Cada uma mostra a variação da vez e a duração estimada, e a tela oferece também "Não fui". (proposta)
- No card de cada ficha aparecem os grupos musculares que ela trabalha (por exemplo, Quadríceps, Costas, Bíceps), e não os nomes dos exercícios. Os grupos vêm do cadastro dos exercícios da ficha. (decidido)
- Tocar em "Começar treino" não inicia o treino direto, porque o usuário precisa poder mudar a ficha nesse momento. (decidido) Abre a tela "Conferir o treino", onde ele pode trocar de ficha, escolher a variação, e trocar, tirar ou acrescentar exercícios. Nada é gravado e o relógio não corre até "Iniciar treino". O que for mudado ali vale só para o dia. (proposta)
- Ao iniciar, o treino recebe uma cópia dos exercícios e das séries da variação. Tudo o que for mudado no dia vale só para aquele treino; a ficha não é tocada. (proposta)
- Mudanças possíveis no dia: (pular e trocar: decidido; as demais: proposta)
  - pular um exercício;
  - trocar um exercício por outro do cadastro, ficando registrado qual era o original;
  - acrescentar um exercício;
  - acrescentar ou remover uma série.
- Para cada série o usuário informa carga e repetições e marca como concluída. (decidido)
- Com o treino em execução, a tela de registrar a série não mostra a hora de início, o tempo decorrido nem o descanso. Esses dados aparecem só no resumo do treino, que reúne tudo, e depois no histórico. (decidido)
- O app não passa sozinho para o exercício seguinte. O número de séries pode variar de um dia para o outro, então há um botão para ir ao próximo exercício e o usuário decide quando avançar, tendo feito mais ou menos séries do que o previsto. (decidido) Depois da última série prevista, a tela oferece mais uma, preenchida como a anterior. Séries previstas e não feitas ficam registradas como não feitas. (proposta)
- É preciso poder voltar ao exercício anterior, para o caso de um toque errado em "próximo". (decidido) Por isso a navegação são dois botões lado a lado, "Anterior" e "Próximo", cada um mostrando o nome do exercício para onde leva. Ir e voltar não apaga nem conclui nada. No primeiro exercício só existe "Próximo"; no último, só "Anterior". (proposta)
- Carga e repetições podem ser ajustadas por botões de mais e menos (2,5 kg na carga, 1 nas repetições) ou digitadas diretamente, tocando no número. (decidido) O passo de 2,5 kg pode ser alterado nas configurações. (proposta)
- Séries de aquecimento e séries de trabalho são contadas separadamente: "aquecimento 1", "trabalho 1", "trabalho 2". (decidido) A tela mostra o número da série dentro do seu tipo, sem total ("2 de 3"), porque a quantidade de séries pode mudar no dia. (decidido)
- Na própria tela de registro o usuário escolhe o tipo de cada série, aquecimento ou trabalho, podendo mudar o que veio da ficha. (decidido)
- O seletor de tipo diz que série o usuário vai fazer agora, e nunca consome uma série prevista do outro tipo: (proposta)
  - Ao ligar um tipo, a série atual passa a ser a próxima série prevista e ainda não feita daquele tipo.
  - Se não houver nenhuma, o app cria uma série nova daquele tipo naquele ponto, preenchida como a última do mesmo tipo.
  - As séries previstas do outro tipo continuam na barra, na mesma ordem.
  - Exemplo: com o aquecimento 1 feito e a 1ª de trabalho como próxima, ligar "Aquecimento" cria o aquecimento 2; as três séries de trabalho continuam previstas. Voltar para "Trabalho" antes de concluir desfaz a criação.
- **Barra de séries.** As séries do exercício aparecem numa única fileira, cada uma desenhada como um halter deitado. Quando não cabem na largura da tela, a fileira desliza para os lados, com a série atual no centro. (decidido; até 30/11/2026 cada série era uma anilha numa barra comprida, e o usuário trocou pelo halter deitado, opção B de `telas/18-series-como-halter`. O texto deste documento ainda diz "anilha" e "barra de anilhas" em vários pontos: leia como o halter e a fileira de halteres.)
  - Embaixo de cada anilha há uma tabelinha com duas colunas, a data da última vez e "hoje", e duas linhas, carga e repetições; os nomes das linhas ficam fixos à esquerda da barra. A coluna de hoje é preenchida conforme as séries são concluídas, e a da última vez traz, em cinza, o que foi feito naquela mesma série; onde não houve série equivalente, um traço. Não existe uma linha de texto separada com a última vez. (pedido do usuário em 30/11/2026, no lugar das duas linhas "hoje" e data com "carga × repetições" que as telas 02 e 10 mostram. O desenho está em `telas/16-series-em-tabela`, quadro 1, que ele aprovou no mesmo dia: "a tabela ficou bem melhor, pode manter". Onde não há comparação, a tabela é a simples: em cada série, "carga" e "reps" como cabeçalho de duas colunas e os valores numa linha só, embaixo, sem nomes à esquerda; desenho em `telas/19-esconder-comparacao`, quadro 2.)
  - Um botão com ícone, à direita da linha das séries, mostra ou esconde a comparação com a última vez na tela de registro. Escondida, a tabela passa ao formato simples e a página ganha uma linha de altura. (decidido; pedido e aprovado pelo usuário em 30/11/2026, tela `telas/19-esconder-comparacao`.) A comparação começa escondida, e mesmo que o usuário a ligue num exercício, ao entrar no exercício seguinte ela vem escondida de novo: a escolha não fica guardada. (decidido; "o padrão é escondido por default e, mesmo se ele estiver ativado, quando entrar no próximo exercício ele vem desativado", 30/11/2026) O botão não aparece num exercício que nunca foi feito. (proposta)
  - O formato simples é o de todo lugar sem comparação: resumo do treino, treino concluído, treino não concluído, visão de dia do calendário e análise de um treino. (decidido; "usar esse padrão de tabela onde não tem comparação nas outras telas", 30/11/2026)
  - A contagem total de séries do exercício fica logo abaixo do nome dele, com o total e a divisão por tipo ("9 séries: 4 aquec. + 5 trab."), para o usuário saber se há séries fora da tela. (decidido)
  - Nas pontas da barra, uma marca diz quantas séries estão escondidas de cada lado ("‹ 3", "2 ›"); sem séries escondidas, a marca não aparece. (proposta)
- **Ir e voltar do resumo.** Durante a execução, o usuário precisa de um caminho visível para o resumo do treino. (decidido) Toda tela de registro tem, no topo, o botão "Resumo do treino", no canto oposto ao do botão de pausar. No resumo, um botão "Continuar", com o nome do exercício em andamento, volta para ele, e tocar em qualquer exercício da lista leva direto a ele. O resumo é a tela-mãe do treino e não tem seta de voltar; sair do treino é pelo botão de pausar. (proposta)
- **A mesma barra em todo o app.** O resumo do treino em andamento, o treino não concluído e a visão de dia do calendário mostram cada exercício com a mesma barra de anilhas da tela de registro, em tamanho menor, com a carga e as repetições embaixo de cada série. (decidido)
  - Como um exercício pode ter mais séries do que cabem na largura, cada barra desliza para os lados por conta própria, com a mesma marca de séries escondidas, e o total de séries aparece junto ao nome. (decidido: precisa rolar; forma: proposta)
  - A lista de exercícios rola para cima e para baixo; o topo da tela, com os dados do treino, fica fixo. (proposta)
  - Um exercício pulado mantém a tag do grupo muscular no fim da linha, e a marca "pulado" fica abaixo do nome. (decidido)
- Os campos já vêm preenchidos (decidido), nesta ordem de preferência: (proposta)
  1. o previsto na ficha, se ele foi alterado depois do último treino daquela variação (subir a carga na ficha de 60 para 65 kg tem que aparecer no treino seguinte);
  2. o que foi feito na série equivalente (mesmo tipo e mesma posição) da última vez em que o exercício foi feito na mesma ficha e variação;
  3. o que foi feito da última vez em que o exercício apareceu em qualquer ficha;
  4. o previsto na ficha;
  5. em branco.
- Cada série é lembrada separadamente. Se da última vez foram 60 kg × 10 e depois 65 kg × 10, a 1ª série de trabalho vem com 60 × 10 e a 2ª com 65 × 10. (proposta)
  - Se hoje a carga de uma série foi diferente da última vez, as séries seguintes do mesmo tipo vêm com a mesma diferença aplicada: última vez 65 kg, mais os 2,5 kg de hoje, 67,5 kg. Vale só para a carga, não para as repetições. O valor da última vez continua visível na barra. (O usuário viu as duas versões, esta e a que ignora o aumento de hoje, e não escolheu; esta é a recomendação do autor.)
  - Uma série a mais, sem equivalente na última vez, vem preenchida como a série anterior do mesmo tipo feita hoje.
- A "última vez" de um exercício é a última em que ele foi feito na mesma ficha e variação; se nunca foi feito nela, a última em qualquer ficha. (proposta)
- Cada série concluída é gravada na hora. Fechar o app no meio do treino não perde nada, e ao reabrir o treino continua de onde parou. (proposta)
- O app registra o dia e a hora de início e de fim de cada treino e mostra quanto tempo ele durou. (decidido)
  - Início: o momento do toque em "Iniciar treino". (proposta)
  - Fim: o momento em que a última série foi concluída, e não o do toque em "Encerrar", para que o tempo parado depois do treino não entre na conta. (decidido em 02/12/2026, ao ver um treino de "8 min" no resumo fechar como "07:12 a 07:14, 3 min")
  - Cada série concluída guarda a hora em que foi marcada. (proposta)
  - Corrigir um treino depois não mexe nesses horários. Início e fim podem ser ajustados à mão. Num treino lançado depois, em data passada, eles são informados à mão ou ficam em branco. (proposta)
- **Pausar a qualquer momento.** Durante o treino há sempre um botão de pausar, só com o ícone, sem texto. Ao pausar, ele dá lugar a dois botões no mesmo lugar: "Encerrar" e "Continuar". (decidido)
  - Enquanto o treino está pausado, não é possível registrar séries, e o tempo parado não entra na duração. (proposta)
  - "Continuar" volta exatamente para onde o usuário estava.
  - "Encerrar": se todas as séries estão concluídas ou puladas, o treino fica *concluído*; se sobraram séries, fica *não concluído*. Não há outra tela de confirmação, porque pausar já foi o primeiro passo. (proposta)
- **Setas de comparação no cartão da série.** No lugar da frase "última vez 65 kg, mais 2,5 de hoje", o cartão mostra numa linha a última vez e a diferença para ela: "última vez 65 kg × 10", seguida de triângulos com a unidade, verde para cima quando subiu e vermelho para baixo quando caiu ("▲ 2,5 kg", "▼ 1 rep"). (decidido em 01/12/2026: opção A da tela `telas/27-ultima-vez-com-setas`; ele chegou a pedir só as setas, sem o valor antigo, e voltou à opção A)
  - A linha fica centralizada no espaço entre o seletor de aquecimento e trabalho e os números. (decidido em 01/12/2026)
  - A comparação é com a mesma série do treino anterior daquele exercício. Se não houver, a linha mostra "última vez --". (decidido em 01/12/2026)
  - A diferença acompanha os toques em menos e mais. Um valor sem diferença não ganha seta; com tudo igual, a linha mostra só a última vez. (proposta)
  - O verde aparece só aqui; o vermelho é o mesmo de encerrar e excluir. (proposta)
  - Na série por tempo, a linha mostra o tempo da última vez e a seta compara em segundos ("▲ 5 s"). (proposta)
- **Editar na tela de registrar série.** Ao lado do botão de pausar há um botão de editar (o lápis). Ele abre uma folha com duas opções, "Trocar exercício" e "Pular exercício", que deixam de ser botões no rodapé da tela. (decidido em 01/12/2026)
  - "Pular exercício" pede confirmação antes de pular. (decidido em 01/12/2026) Textos: "Pular <exercício>?", com "Pular" e "Cancelar". (proposta)
  - "Anterior" e "Próximo" ficam sempre no fim da página, onde antes ficavam "Trocar exercício" e "Pular". (decidido em 01/12/2026)
  - O desenho está em `telas/25-editar-na-tela-do-exercicio`, aprovado pelo usuário em 01/12/2026.
- **Cartão da série mais alto e alinhado.** O cartão em que se ajustam a carga e as repetições fica mais alto, aproveitando o espaço que sobrou na tela, e as duas linhas ficam alinhadas: os números terminam no mesmo ponto, "kg" e "reps" começam na mesma vertical, e os botões de menos e de mais, maiores, ficam nas bordas. Não se escreve "carga" nem "repetições" sobre os números: a unidade já diz. (decidido em 01/12/2026: opção A da tela `telas/26-cartao-da-serie-alinhado`, sem os rótulos) O cartão da série por tempo segue o mesmo alinhamento. (proposta)
- **Ícones de parar e de encerrar.** "Encerrar treino", o botão que aparece quando tudo está feito (no resumo e no lugar do "Próximo"), usa o círculo com visto, porque ali o treino terminou. "Encerrar", o botão de borda vermelha que aparece depois de pausar e encerra antes do fim, e "Parar", do cronômetro, usam o quadrado dentro de um círculo. (decidido em 01/12/2026, na tela `telas/28-icone-de-parar`: opção E para "Encerrar treino", opção B para os outros dois) O quadrado sozinho, que era o ícone até a 0.3.0, parecia "só um quadrado". No código são dois nomes de `src/ui/Icon.tsx`, `finish` e `stop`, nunca um ícone escolhido na tela.
- **Encerrar quando tudo está feito.** Quando todas as séries do treino estão feitas ou puladas, o botão de baixo do resumo deixa de ser "Continuar: …" e passa a ser "Encerrar treino". (decidido em 01/12/2026) Na tela de registrar série nada muda de lugar: quando tudo está feito, o botão "Próximo" dá lugar a "Encerrar treino", e o resto da tela continua como é. (decidido em 01/12/2026, ao ver a tela `telas/24-encerrar-treino`)
  - "Encerrar treino" pede confirmação. Confirmando, o app abre direto a tela do treino concluído daquele dia. (decidido em 01/12/2026) Textos da confirmação: "Encerrar o treino?", com "Encerrar" e "Cancelar". (proposta)
  - Encerrar pelo caminho de pausar ("Encerrar" ao lado de "Continuar") continua sem confirmação, porque pausar já foi o primeiro passo, e também abre a tela do treino encerrado, concluído ou não concluído. Um treino descartado, sem nenhuma série feita, volta para a tela Hoje. (proposta)
  - Voltar da tela do treino encerrado leva à tela Hoje. O toast "Treino encerrado" continua aparecendo. (proposta)
  - O desenho está em `telas/24-encerrar-treino`.
- **Treino não concluído.** Conta como feito para o planejamento e para a alternância de variações. (decidido) O usuário pode, a qualquer momento, continuar o mesmo treino de onde parou, editá-lo, marcá-lo como concluído ou excluí-lo. (continuar e excluir: decidido; editar e marcar como concluído: proposta) Excluir apaga o treino como se não tivesse acontecido, e o planejamento se recalcula. (proposta)
- Treino esquecido aberto: se o app for aberto em outro dia com um treino ainda em andamento, ele é encerrado automaticamente como *não concluído*, com a hora da última série concluída como fim. (decidido) "Esquecido" quer dizer: a última atividade foi num dia anterior e já se passaram pelo menos 3 horas desde ela. Um treino que atravessa a meia-noite com o usuário treinando não é encerrado. (proposta, da revisão final da entrega 2: sem as 3 horas, travar e destravar o celular à meia-noite encerrava o treino em uso) Se nenhuma série foi concluída, o treino é descartado, como se não tivesse sido iniciado. (proposta)
- O usuário precisa saber que existem treinos não concluídos, para corrigi-los depois e manter o histórico correto. (decidido) Como: um aviso na tela inicial com a quantidade, um selo no histórico e no calendário, e um filtro no histórico. (proposta)
- Num treino continuado depois, a duração soma apenas os períodos em que ele esteve em andamento. (proposta)
- Treinos já finalizados podem ser corrigidos depois. (proposta)

O desenho dessas telas está em `telas/01-comecar-treino`, `telas/02-registrar-serie-e-pausar`, `telas/03-nao-concluido-e-toasts`, `telas/10-treino-estilo-final` e `telas/13-treino-estados-complementares`.

### 5.6 Cálculos

**Trabalho.** Carga × repetições, somando apenas as séries de trabalho concluídas. O aquecimento fica registrado, fora da soma. (fórmula: decidido; aquecimento fora: proposta) O trabalho não aparece nas telas de registro do treino: fica para o histórico, os gráficos e as análises, por série, por exercício e por treino. (decidido)

```text
trabalho  80 kg × 8  = 640
trabalho  80 kg × 8  = 640
trabalho  80 kg × 7  = 560      trabalho do exercício: 1.840 kg
```

Exercício feito só com o peso do corpo é registrado com carga 0 e, portanto, trabalho 0. É uma limitação conhecida e aceita nesta versão. (proposta)

**Duração estimada**, calculada antes de iniciar: (estimar: decidido; fórmula: proposta)

```text
duração = séries × tempo por série + (séries − 1) × descanso
```

- *séries*: todas as séries planejadas, aquecimento e trabalho, dos exercícios não pulados.
- *tempo por série*: 1 minuto, ajustável nas configurações. (valor: decidido)
- *descanso*: o da ficha; se a ficha não definir, 2 minutos, ajustável nas configurações. (valor: decidido)

Exemplo: 4 exercícios com 2 aquecimentos e 3 séries de trabalho cada, ou 20 séries. Com 1 min 30 s de descanso definido na ficha: 20 × 60 s + 19 × 90 s ≈ 49 min. Sem descanso definido na ficha: 20 × 60 s + 19 × 120 s = 58 min.

As durações que aparecem nas telas desenhadas ("cerca de 44 min") são ilustrativas e foram escritas antes desses valores.

Depois do treino, a duração real aparece ao lado da estimada. Ajustar a estimativa automaticamente com base no histórico fica para depois.

### 5.7 Acompanhamento

- **Evolução por exercício.** Abre ao tocar num exercício na lista da aba Análises. O desenho completo, com a ordem dos exercícios, a visão em números e o exportar em CSV, está em [2026-12-01-analises-design.md](2026-12-01-analises-design.md), que vale no lugar do que segue onde os dois divergirem. (decidido em 01/12/2026)
  - Dois gráficos separados, com o mesmo eixo de datas: a maior carga em série de trabalho de cada treino, em linha, e o trabalho de cada treino, em barras. Nunca os dois num gráfico só com duas escalas.
  - Seletor de período: 1 mês, 3 meses, 6 meses, tudo.
  - Tocar num ponto ou numa barra mostra o valor daquele dia.
  - Abaixo dos gráficos, a lista dos treinos em que o exercício foi feito, com data, ficha, séries e trabalho.
- **Adicionar exercício com busca.** "Adicionar exercício", na ficha ou no treino do dia, abre uma tela com barra de pesquisa. (decidido) A lista filtra a cada letra, sem diferenciar maiúsculas e acentos, com o trecho encontrado destacado e os filtros por grupo muscular logo abaixo. Dá para marcar vários exercícios e adicionar todos de uma vez; os que já estão na ficha aparecem apagados. Se nada for encontrado, a tela oferece criar o exercício com o nome digitado. A mesma tela serve para "Trocar exercício", escolhendo um só. (proposta)
- **Lista e cadastro de exercícios.** A lista fica em ordem alfabética, com busca e filtro por grupo muscular, e mostra em cada exercício a tag do grupo e a data da última vez. O cadastro tem nome e grupo muscular, mostra onde o exercício é usado, e segue o padrão das fichas: "Salvar" no topo e "Arquivar" no menu de três pontos. (proposta)
- **Simulador de trabalho.** Na área de análises, o usuário monta combinações de carga e repetições e compara o trabalho de cada uma. Exemplo: 15 repetições com 59 kg (885 kg) contra 8 repetições com 70 kg (560 kg). (decidido) Cada combinação tem número de séries, repetições e carga; o app mostra o trabalho de cada uma e a diferença entre elas, e permite partir do que foi feito na última sessão de um exercício. A comparação é só pelo trabalho; o app não diz qual treino é melhor por outros critérios. (proposta)
- **Análise de um treino.** Abre ao tocar num treino do histórico ou em "Ver análise deste treino" no calendário. Mostra a duração real contra a prevista, o trabalho total comparado com a vez anterior da mesma ficha e variação, e o trabalho dividido por exercício e por grupo muscular, em barras. (proposta)
- **Área "Análises".** Reúne tudo o que é análise e gráfico: o histórico de treinos, a evolução de cada exercício e o simulador, alternados por um seletor no topo. (decidido em 01/12/2026: "as análises e gráficos vão ficar dentro da rota dos gráficos") Na área "Exercícios" nada disso aparece: procurar um exercício ali e tocar nele abre o cadastro, como hoje. (decidido em 01/12/2026; antes a proposta era pôr a evolução de cada exercício na área "Exercícios", com um lápis para chegar ao cadastro) Na evolução de um exercício, dentro das análises, há um botão para exportar os dados em CSV e não há lápis. (decidido em 01/12/2026, tela `telas/31-exportar-csv`)
- **Histórico de treinos.** Lista dos treinos feitos, do mais novo para o mais antigo: data, hora de início e de fim, ficha e variação, trabalho total, duração real e estimada. Abrir um treino mostra tudo o que foi registrado, incluindo o que foi pulado ou trocado. (histórico: decidido; conteúdo: proposta)

### 5.8 Telas

Pedidas pelo usuário: cadastro de exercícios, cadastro de fichas, histórico de treinos, histórico de alterações de ficha, e calendário por dia, semana e mês. (decidido)

Organização, com cinco áreas na barra de baixo e as configurações num ícone no topo da tela inicial: (aprovada pelo usuário nas telas)

| Área | O que tem |
| --- | --- |
| Hoje | começar treino (ficha programada primeiro, depois as outras), "Não fui", aviso de treinos não concluídos; durante o treino, o registro série a série, o resumo do treino e a pausa |
| Calendário | dia, semana e mês; tocar num dia abre a visão do dia |
| Fichas | lista, edição, variações, séries previstas, regra de repetição, histórico de versões, arquivadas |
| Exercícios | lista com busca e filtro, e cadastro |
| Análises | histórico de treinos, análise de um treino, evolução de cada exercício (com exportar em CSV) e simulador de trabalho |
| Configurações | tempo padrão por série, descanso padrão, passo da carga, versão do app, cópia do registro de erros e aviso de que os dados ficam só no aparelho |

### 5.9 Aparência, avisos e erros

- **Tema escuro, e só ele.** Não há tema claro nem opção de alternar. (decidido)
- **Fundo preto puro.** Na rodada de cores, o usuário escolheu o fundo preto de verdade (`#000000`), com as superfícies em cinzas muito escuros. Na tela AMOLED do S23 isso dá contraste máximo. (decidido) A cor de destaque, que é também a das séries de trabalho, continua sendo o amarelo: o usuário comparou oito alternativas (laranja, coral, giz, tangerina, cobre, limão claro e pink, além do amarelo) e ficou com ele. (decidido)

  Paleta final, usada em todas as telas da pasta `telas/`:

  | Papel | Cor |
  | --- | --- |
  | Fundo | `#000000` |
  | Superfícies, da mais baixa à mais alta | `#0E0F10`, `#141516`, `#202224`, `#2A2C2F` |
  | Linhas e contornos | `#1F2123`, `#33363A`, `#4A4E53` |
  | Texto principal e carga | `#F2F0EA` |
  | Texto secundário e apagado | `#B9BBBF`, `#8C9096`, `#6E7278` |
  | Destaque e séries de trabalho | `#F2B824` |
  | Séries de aquecimento | `#5B9BF0` |
  | Repetições | `#F2F0EA` (a mesma do texto; até 30/11/2026 era o verde `#5FD4A8`) |
  | Perigo (encerrar, excluir) | `#F08A7B` |

- **Cor por tipo de série.** Aquecimento é azul e trabalho é amarelo, em todo o app. (decidido) Na tela de registro, o seletor de tipo, o número da série, a anilha da vez e o botão "Concluir série" seguem a cor do tipo ligado. (proposta)
- **Carga e repetições na mesma cor.** As repetições voltaram a ser brancas, como a carga: com a tabelinha, o cabeçalho ou o nome da linha já diz qual número é qual. (decidido; "podemos voltar a cor de repetições para branco, não precisa ser verde mais", 30/11/2026. Antes as repetições eram verdes em todo lugar.) Nos gráficos das análises, em que carga e repetições podem dividir o mesmo desenho, a cor das repetições ainda precisa ser confirmada com o usuário antes da entrega 4.
- **O app quase não usa verde.** A única exceção são os triângulos de comparação do cartão da série, verdes quando o valor subiu (ver "Setas de comparação no cartão da série"). O estado "concluído" de um treino não usa verde: usa a mesma marca cheia amarela que significa treino feito no calendário. (decidido) Pela mesma razão, o toast de sucesso não é verde: tem o fundo neutro das superfícies e o ícone de confirmação branco. (decidido em 01/12/2026: o usuário pediu para ver o toast de sucesso em verde, viu na tela `telas/23-toasts` e preferiu a versão neutra)
- **Direção visual "Anilha".** Números altos e estreitos, e as séries de um exercício desenhadas como halteres deitados numa fileira: pequeno e azul para aquecimento, maior e amarelo para trabalho, cheio quando feita, só contorno quando falta, contorno com brilho na série da vez. (decidido; o nome da direção ficou, mas a forma passou de anilha a halter em 30/11/2026, por escolha do usuário na tela `telas/18-series-como-halter`. O ícone do app não mudou.)
- **Ícones.** A interface usa ícones com fartura: na barra de navegação, nos avisos, nas informações de cada ficha (exercícios, dia, duração) e nos botões. (decidido) Todos de uma mesma biblioteca, com traço uniforme; halter e anilha são os ícones de identidade do app. (proposta)
- **Cores num conjunto único.** A rodada de variações de cores, pedida pelo usuário para depois de todas as telas, já foi feita e resultou na paleta acima. (decidido) As cores ficam num único conjunto de nomes (fundo, superfície, texto, aquecimento, trabalho, repetições, perigo), e nenhuma tela usa cor escrita à mão: trocar a paleta deve ser mudar esse conjunto, sem mexer nas telas. (proposta)
  - Uma verificação automática das três cores de dados (amarelo, azul e verde) sobre fundo escuro mostrou que elas se distinguem bem entre si, inclusive para daltônicos, e têm contraste suficiente. O amarelo e o verde saíram mais claros do que o recomendado para áreas grandes preenchidas, como as barras dos gráficos. O usuário viu uma paleta de tons mais fechados e preferiu manter os tons vivos; fica como observação para quem construir os gráficos.
- **Sem risco de toque errado.** Na edição da ficha, "Salvar" fica no topo da tela, longe de "Adicionar exercício", que fica no fim da lista. (decidido) Como regra geral, dois botões com efeitos diferentes não ficam encostados, e uma ação destrutiva nunca fica colada ao botão principal da tela. Sair de uma edição com mudanças não salvas pede confirmação. (proposta)
- **Telas aprovadas antes de construir.** O usuário vê e aprova o desenho de todas as telas antes de qualquer implementação. As telas aprovadas ficam registradas junto deste documento e passam a ser a referência de aparência. (decidido)
- **Toasts.** O retorno das ações (salvou, marcou falta, finalizou treino) aparece em toasts. (decidido)
  - Toda ação que grava, muda ou apaga alguma coisa confirma com um toast quando dá certo, em todas as telas em que isso faça sentido; quando dá errado, vale o toast de erro abaixo. (decidido em 01/12/2026: "quero sempre toasts de alterações na tela, para as ações, salvo com sucesso, ou erro e com o log para copiar")
  - O toast de sucesso é para ações como criar ou editar uma ficha, um exercício, uma configuração. Durante o treino em andamento não há toast de sucesso: concluir série, ajustar valor, passar de exercício, trocar, pular, mudar a ordem, nada disso confirma com toast, porque a própria tela já mostra o que mudou. (decidido em 01/12/2026: "não durante o treino, isso seria um inferno")
  - Durante o treino continuam aparecendo o toast de erro e o de aviso, quando for o caso, e o toast que confirma o fim do treino, que já existia. (proposta)
  - As cores dos três tipos: sucesso neutro (sem cor), aviso em azul, erro em vermelho. (decidido em 01/12/2026)
  - Todo toast, de qualquer dos três tipos, fecha ao ser arrastado para o lado com o dedo; não há botão "X". (decidido em 01/12/2026: o usuário pediu primeiro um botão de fechar em todos e, ao ver a tela `telas/23-toasts`, trocou o "X" pelo gesto de arrastar) Vale arrastar para a esquerda ou para a direita. (proposta) O de sucesso e o de aviso também somem sozinhos; o de erro só sai arrastando.
  - Há um terceiro tipo, o toast de aviso, em azul, para quando o app precisa avisar algo que não é sucesso nem erro. (decidido em 01/12/2026) Ele também fecha arrastando e some sozinho. Usos iniciais: quando uma regra do app impede a ação ("Este exercício já tem séries feitas e não pode ser trocado.") e quando não havia nada a gravar ("Nada mudou"); antes esses dois casos apareciam como toast de sucesso. (decidido em 01/12/2026) O desenho está em `telas/23-toasts`.
  - O desenho dos três tipos e do gesto de fechar foi aprovado pelo usuário em 01/12/2026 (`telas/23-toasts`).
  - Ações fora do treino que passam a confirmar com toast de sucesso, porque não confirmavam: desfazer a falta na tela Hoje ("Falta desfeita"), desfazer o arquivamento de ficha ou de exercício pelo "Desfazer" do toast ("Ficha A reativada", "Exercício reativado"), mudar uma configuração ("Configuração salva") e lançar treino em data passada ("Treino lançado"). "Iniciar treino" e "Continuar treino" ficam sem toast, porque abrem o treino na hora. (proposta, mostrada ao usuário em 01/12/2026)
  - Quando o app encerra sozinho um treino esquecido aberto, mostra um toast de aviso dizendo isso. (proposta, mostrada ao usuário em 01/12/2026)
  - O toast de aviso fica um pouco mais na tela que o de sucesso (6 segundos contra 4), porque a mensagem costuma ser mais comprida. (proposta)
- **Erros.** Em qualquer erro aparece um toast com a mensagem "Aconteceu um erro" e um botão "Copiar log". (decidido)
  - O botão copia para a área de transferência os detalhes técnicos: data e hora, tela e ação em andamento, mensagem e rastro do erro, versão do app. (proposta)
  - O toast de erro fica na tela até ser dispensado; os demais somem sozinhos. (proposta)
  - Nenhum erro é engolido em silêncio: tudo o que falha passa por esse caminho único. (proposta)
  - Dados pessoais de treino não entram no log. (proposta)

### 5.10 Ícone do app

- O ícone é uma barra com anilhas que diminuem de dentro para fora, dentro de um anel de progresso. A barra diz "musculação"; o anel diz "acompanhar". (decidido: o usuário escolheu essa ideia entre seis, que incluíam só a barra, um selo de registrado, uma linha de evolução, um dia de calendário e três barras empilhadas)
- Cores da paleta do app: fundo preto, anel e anilhas em amarelo, trilho e barra em cinza. (decidido)
- Precisa funcionar nos formatos do Android: recortado em círculo e em quadrado arredondado, legível em tamanho pequeno, e numa cor só para os ícones temáticos. (proposta)
- A versão escolhida é a do anel com trilho: o arco amarelo preenche três quartos de um trilho cinza, e a barra fica no centro. O usuário a preferiu a três alternativas (anel grosso sem trilho, anel com trecho azul, barra atravessando o anel). (decidido)
- Os arquivos estão em `telas/icone/`: `icone.svg` (completo, com fundo preto), `icone-frente.svg` (só o desenho, para a camada da frente do ícone adaptável do Android), `icone-uma-cor.svg` (para os ícones temáticos) e `icone-512.png`.

### 5.11 Padrão de qualidade

O usuário quer um projeto profissional, com as melhores práticas. (decidido) Na prática, isso significa no mínimo: (proposta)

- TypeScript em modo estrito, com lint e formatação automáticos.
- Regras de negócio (planejamento, cálculos, pré-preenchimento) separadas da interface e do banco, com testes automáticos.
- Mudanças na estrutura do banco local feitas por migrações versionadas, para que uma atualização do app nunca perca dados.
- Componentes de interface reutilizáveis e um conjunto único de cores, espaçamentos e tipografia.
- Tratamento de erro centralizado (seção 5.9).
- Acessibilidade básica: contraste suficiente no tema escuro e alvos de toque grandes.
- Histórico de versões em git, com mudanças pequenas e descritas.

## 6. O que fica com quem construir

- Aparência: segue as telas aprovadas pelo usuário (anexo B) e a paleta da seção 5.9. Onde uma tela não cobrir um caso, o critério é leitura fácil com o celular na mão, alvos de toque grandes e poucos toques por série.
- Biblioteca de ícones, desde que com traço uniforme e parecido com o das telas.
- Como gerar e instalar o APK, respeitando a restrição de nenhum serviço pago.
- Estrutura interna do código e do banco local.
- Ordem de construção. Sugestão: exercícios e fichas; registro do treino; planejamento e calendário; históricos e evolução.

A lógica de planejamento (vencimentos, regra do dia, faltas) concentra a maior parte das regras e deve ficar isolada da interface e coberta por testes automáticos, com os exemplos deste documento como casos de teste.

## 7. Desenvolvimento

Decisões tomadas com o usuário depois de fechado o desenho.

### Repositório e distribuição

- O código fica num repositório público e de código aberto no GitHub, na conta do usuário. (decidido)
- Licença MIT. (decidido)
- O código inteiro é em inglês (nomes, comentários, testes, mensagens de scripts e de commits), e o `README.md` também. Só o que aparece dentro do app é em português do Brasil. Este documento e os planos continuam em português. (decidido)
- Vão para o repositório o código, este documento, as telas e o ícone. A pasta de rascunhos `.superpowers/` fica de fora. Como o repositório é público, nada de dados pessoais nem de treinos reais entra nele. (proposta)
- O app chega ao celular por Wi-Fi, com a depuração sem fio do Android. (decidido)
- O aparelho roda Android 17 com One UI 9.0. (informado pelo usuário)
- O instalador é gerado na máquina do usuário, compilando o projeto Android com o Gradle, sem conta em serviço nenhum. (proposta)

### Ambiente

- O autor instala e configura tudo o que for preciso para o projeto rodar. (decidido)
- Situação da máquina em 30/11/2026: WSL2 com rede em modo espelhado; Node, pnpm, git e a ferramenta de linha de comando do GitHub já instalados e autenticados; faltam o Java e o kit de desenvolvimento do Android, incluindo a ferramenta que conversa com o celular.
- Não há senha de administrador disponível para a instalação, então Java e kit do Android são instalados na pasta do usuário, sem alterar o sistema. (proposta)

### Tecnologia

O usuário viu estas escolhas e não pediu mudança. (proposta)

| Parte | Escolha |
| --- | --- |
| Framework | Expo, na versão estável mais recente, com a arquitetura nova do React Native |
| Linguagem | TypeScript em modo estrito |
| Navegação | Expo Router, com abas na parte de baixo |
| Banco | SQLite no aparelho, com Drizzle para tabelas tipadas e migrações versionadas |
| Gerenciador de pacotes | pnpm |
| Desenho de anilhas e gráficos | SVG |
| Fontes | Barlow e Barlow Condensed, embutidas no app |
| Testes | de unidade nas regras puras; de componente nas telas com mais lógica |
| Qualidade | lint e formatação automáticos antes de cada commit |

### Arquitetura

Três camadas, com dependência só de cima para baixo: (proposta)

1. **Regras puras:** planejamento, cálculos e pré-preenchimento, sem tela e sem banco, cobertas por testes com os exemplos deste documento.
2. **Dados:** tabelas, migrações e consultas. A interface nunca acessa o banco diretamente.
3. **Interface:** telas e componentes, lendo por consultas que se atualizam quando o dado muda.

Decisões de dados: identificadores únicos gerados no aparelho; datas de criação e alteração em todo registro; carga guardada como número inteiro, em gramas, para não haver erro de arredondamento; cada série concluída gravada na hora, em transação própria; versão da ficha guardada como retrato completo.

### Entregas

Quatro entregas instaláveis, cada uma testada no aparelho antes da seguinte: exercícios e fichas; registro do treino; planejamento e calendário; análises. (proposta)

## 8. Projeto 2: sistema web no desktop (fora deste documento)

Depois do app, o usuário quer um sistema web para ver os dados numa tela grande, pareado com o celular por QR code. (decidido) Ele terá o seu próprio desenho. O que já está definido:

- Sem nuvem e sem serviço pago: os dados vão do celular para o computador pela rede local. (decidido)
- A princípio, o desktop é só para consulta; cadastro e edição ficam no celular. (decidido)
- O sistema web gera um arquivo de backup a partir dos dados recebidos, para o usuário guardar onde quiser, e o app do celular ganha uma função para ler esse arquivo e restaurar os dados. (decidido)
- Caminho recomendado para levar os dados do celular ao computador, ainda sem resposta explícita do usuário: o sistema roda no computador e mostra um QR code; o app lê o código e envia os dados pelo Wi-Fi. O computador guarda a própria cópia, que é de onde sai o backup. (proposta)

O que o projeto 1 precisa garantir para isso: os cuidados com os dados descritos na seção 4, e nada mais. Nenhuma tela ou função de sincronização ou de backup entra no app agora.

## Anexo A: exercícios pré-carregados

Lista montada com o usuário: o autor propôs uma primeira versão e o usuário tirou, acrescentou e renomeou até aprová-la. São 90 exercícios em 13 grupos. (decidido)

Cada exercício pertence a um grupo muscular só. Exercícios medidos por tempo, como a prancha, ficam de fora por enquanto, porque o app registra carga e repetições. O usuário pediu a prancha em 30/11/2026 e decidiu tratá-la depois que o app estiver pronto (ver 5.1).

| Grupo | Exercícios |
| --- | --- |
| Peito (revisado pelo usuário) | Supino reto com halteres; Supino inclinado com halteres; Supino na máquina; Crucifixo com halteres; Crucifixo inclinado com halteres; Crucifixo na máquina; Voador; Crossover na polia; Flexão de braço |
| Costas (revisado) | Puxada alta pela frente; Puxada alta com pegada supinada; Puxada com triângulo; Barra fixa; Remada curvada com barra; Remada unilateral com halter; Remada baixa na polia; Remada baixa articulada; Remada alta articulada; Remada na máquina; Remada cavalinho; Pulldown com corda; Pulldown com barra |
| Ombros (revisado) | Desenvolvimento com barra; Desenvolvimento com halteres; Desenvolvimento na máquina; Desenvolvimento Arnold; Elevação lateral com halteres; Elevação lateral na polia; Elevação lateral na máquina articulada; Elevação frontal com halteres; Crucifixo invertido com halteres; Voador invertido; Face pull |
| Trapézio | Encolhimento com barra; Encolhimento com halteres; Remada alta |
| Bíceps (revisado) | Rosca direta com barra; Rosca direta com barra W; Rosca alternada com halteres; Rosca martelo; Rosca martelo unilateral; Rosca Scott; Rosca Scott unilateral; Rosca concentrada; Rosca inclinada com halteres; Rosca na polia baixa |
| Tríceps (revisado) | Tríceps na polia com barra; Tríceps na polia com corda; Tríceps na polia unilateral; Tríceps testa; Tríceps francês; Tríceps coice; Supino fechado; Mergulho nas paralelas; Mergulho no banco |
| Antebraço | Rosca de punho; Rosca de punho invertida; Rosca inversa |
| Quadríceps (revisado) | Agachamento livre; Agachamento no Smith; Agachamento hack; Agachamento pêndulo; Agachamento búlgaro; Leg press 45°; Leg press horizontal; Cadeira extensora; Afundo; Passada |
| Posterior de coxa (revisado) | Mesa flexora; Cadeira flexora; Flexora em pé unilateral; Stiff |
| Glúteos | Elevação pélvica; Glúteo na polia; Glúteo na máquina; Cadeira abdutora |
| Panturrilha (revisado) | Panturrilha em pé; Panturrilha em pé unilateral; Panturrilha sentado; Panturrilha no leg press |
| Abdômen | Abdominal supra; Abdominal infra; Abdominal oblíquo; Abdominal na máquina; Abdominal na polia; Elevação de pernas na barra |
| Lombar | Levantamento terra; Hiperextensão lombar; Bom dia; Extensão lombar na máquina |

## Anexo B: telas e ícone

As telas desenhadas, a situação de cada uma e os arquivos do ícone estão na pasta [telas](telas/README.md), em HTML e em imagem. Elas são a referência de aparência; este documento é a referência de comportamento. Onde os dois divergirem, vale o que foi decidido por último, e a divergência deve ser corrigida.
