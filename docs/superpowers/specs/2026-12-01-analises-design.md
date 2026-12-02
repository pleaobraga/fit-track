# fit-track — análises (entrega 4)

Desenho da última entrega, as análises, como ficou depois da conversa de 01/12/2026. Completa a seção 5.7 do [desenho geral](2026-11-30-fit-track-design.md) e substitui o que ela dizia sobre onde fica a evolução de cada exercício.

Situação: telas 29 a 32 aprovadas pelo usuário em 01/12/2026 ("as telas estão aprovadas"), com a evolução na forma da proposta B da tela 32. As regras marcadas como "proposta" são construídas como estão escritas, salvo aviso dele.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar; é construído como está escrito, salvo aviso dele).

Telas de referência: [29-evolucao-pela-ordem](telas/29-evolucao-pela-ordem.html), [30-evolucao-em-numeros](telas/30-evolucao-em-numeros.html), [31-exportar-csv](telas/31-exportar-csv.html) e [32-onde-ficam-as-analises](telas/32-onde-ficam-as-analises.html). Continuam valendo, para o que não mudou, [09-analises-e-configuracoes](telas/09-analises-e-configuracoes.html) e [15-analises-estados-complementares](telas/15-analises-estados-complementares.html).

## Por quê

O usuário quer ver se está evoluindo: carga, repetições e trabalho de cada exercício ao longo do tempo. Desde a versão 0.4.0 ele pode mudar a ordem dos exercícios de um treino, e um exercício feito por último não se compara de igual para igual com o mesmo exercício feito primeiro; a análise precisa levar isso em conta. Ele quer ver isso em gráfico e também em números, e poder levar os dados para uma planilha. (decidido)

## Onde ficam as análises

- Tudo o que é análise e gráfico fica na aba **Análises**. A aba **Exercícios** não mostra gráfico: procurar um exercício ali e tocar nele abre o cadastro, como hoje. (decidido; "as análises e gráficos vão ficar dentro da rota dos gráficos … aí o lápis continua lá")
- A aba Análises tem um seletor de três opções no topo: **Treinos**, **Exercícios** e **Simulador**. (decidido, tela 32 quadro 2)
  - **Treinos:** o histórico de treinos, como já desenhado (tela 09), e a análise de um treino ao tocar num deles.
  - **Exercícios:** busca e lista dos exercícios que têm pelo menos um treino, cada linha com o nome, o grupo muscular e "N treinos · última vez em dd/mm". Tocar num abre a evolução dele. (decidido, tela 32 quadro 2) Um treino só conta para um exercício quando houve nele pelo menos uma série de trabalho feita: treino só com aquecimento não entra em "N treinos", nem na "última vez", nem na evolução. (decidido em 01/12/2026, pela regra de que só série de trabalho conta)
    - Na linha, a etiqueta do grupo muscular fica ao lado do nome, como na aba Exercícios, e só desce quando não cabe. Quando desce, vai para a linha de baixo, a de "N treinos · última vez em dd/mm", à esquerda desse texto, como estava no desenho. O nome quebra em até duas linhas. (decidido em 01/12/2026: "a tag do exercício só desce se não couber" e "continua na mesma linha do treino e data como você colocou", sobre o quadro 4 da terceira fileira da tela 32)
  - **Simulador:** o simulador de trabalho, como já desenhado.
- O seletor abre em "Treinos". (proposta)

## Evolução de um exercício

Tela "Evolução", aberta pela lista de exercícios da aba Análises. (decidido, tela 32)

- **Barra de cima:** voltar, o título "Evolução" e, à direita, uma chave pequena de dois ícones, um de gráfico e um de lista, que troca entre as duas visões da tela, e ao lado dela o botão de exportar (ver adiante). (decidido em 01/12/2026: "proposta B" da terceira fileira da tela 32; ele não quis a chave larga de "Gráfico | Números", chegou a escolher a proposta A, com a chave na linha da etiqueta, e voltou para a B) Não há lápis: o cadastro do exercício fica na aba Exercícios. (decidido)
- **Nome:** ocupa a largura toda e quebra em até duas linhas; depois disso, reticências. (decidido, tela 32 terceira fileira)
- **Linha abaixo do nome:** a etiqueta do grupo muscular. (decidido, proposta B)
- **Período:** 1 mês, 3 meses, 6 meses, tudo; vale para as duas visões e para o exportar. (decidido para o seletor; o resto é proposta)
- A tela abre na visão dos gráficos. (proposta)

### Visão dos gráficos

- Dois gráficos, sem troca de formato: **linha** para a maior carga por treino e **barras** para o trabalho por treino. (decidido; "o gráfico de barra é pra trabalho e de linha pra peso e não precisa mudar eles")
- Os treinos em que o exercício foi feito fora da posição de sempre aparecem vazados: ponto vazado na linha, barra só contornada, com uma legenda de uma linha ("fora do 1º, a posição de sempre"). (decidido, opção A da tela 29)
- Abaixo dos gráficos, a lista de treinos com o exercício: data, ficha e variação, as séries de trabalho e o trabalho; à esquerda, a posição ("1º", "3º"); quando a posição mudou em relação à vez anterior, a linha fica destacada e diz "mudou de 3º para 1º". (decidido, opção A da tela 29)

### Visão dos números

Pedida pelo usuário: "uma tela pra analisar isso quantitativamente, sem gráfico, com setas pra cima e para baixo". (decidido, telas 30 e 32)

- Uma linha por treino, do mais novo para o mais antigo: data, posição, e três números: maior carga, repetições (as da série mais pesada) e trabalho. Sob cada número, a diferença para o treino de comparação, com triângulo verde para cima ou vermelho para baixo e a unidade ("▲ 5 kg", "▼ 1 rep", "▲ 230 kg"); igual, um "=" apagado. (decidido)
- **Comparar com:** "vez anterior" ou "mesma posição". Na segunda, cada treino é comparado com o último em que o exercício estava na mesma posição; sem um anterior nessa posição, a linha diz "primeira vez nesta posição". O treino mais antigo do período diz "primeiro treino do período". (visto e aprovado pelo usuário nas telas 30 e 32; a escolha abre em "vez anterior": proposta)
- **Resumo por posição**, no topo desta visão: um cartão por posição encontrada no período, com o número de treinos e as médias de maior carga, repetições e trabalho; nas posições que não são a de sempre, a diferença para ela, com as setas. Toda diferença desta visão é tirada entre os números como aparecem na tela (72,5 e 68,8 dão "3,7 kg"), para a conta fechar com o que se vê. (proposta, tela 30 quadro 4; só aparece quando o exercício foi feito em mais de uma posição no período)
- Cada treino é um bloco próprio, com folga entre um e outro, para os fundos destacados não se misturarem; o mesmo vale para a lista de treinos da visão dos gráficos. (decidido; "tem que dar um pouco mais de espaço … os bg estão se misturando")
- O verde, que no app só existia nas setas do cartão da série, passa a aparecer também nestas setas. (proposta)

### A posição

- A posição de um exercício num treino é a ordem em que os exercícios foram de fato feitos. (decidido)
- Ela é tirada da hora da primeira série concluída de cada exercício; num treino lançado em data passada, sem horários reais, vale a ordem da lista. Exercício sem nenhuma série feita não conta; um exercício pulado que chegou a ter série feita conta, pela hora dessa série. (proposta)
- Só série de trabalho conta para um exercício ter sido feito: um exercício em que só o aquecimento foi feito não foi feito, não tem posição e não empurra a posição dos outros. Num exercício feito, a hora que vale continua sendo a da primeira série concluída, aquecimento incluído, porque é quando ele começou. (decidido em 01/12/2026: "se eu fizer só séries de aquecimento no exercício significa que eu não fiz o exercício"; substitui a proposta anterior, em que um aquecimento feito já dava posição)
- "A posição de sempre" é a mais frequente no período mostrado; em caso de empate, a mais recente. (proposta)
- Não é um campo novo no banco: é calculada na leitura. (proposta)

### Exercício por tempo

- Na evolução de um exercício medido por tempo, a "maior carga" dá lugar ao maior tempo por treino e o "trabalho" ao tempo total por treino. Séries por tempo não entram no trabalho (carga × repetições), e as telas dizem isso com a frase "Séries por tempo não entram no trabalho (carga × repetições).". O simulador não é oferecido para exercício por tempo. Quando o mesmo exercício tem séries das duas medidas, a evolução mostra uma de cada vez: um seletor "Repetições | Tempo" sob o período escolhe, abrindo na medida do cadastro. (proposta, do desenho do exercício por tempo; tela 21 quadro 11)
- Na visão dos números, as colunas de um exercício por tempo são maior tempo, carga e tempo total. (proposta)

## Exportar em CSV

- Na tela de evolução, o botão do canto de cima à direita exporta os dados do exercício. (decidido; "vamos ter um botão de exportar esses dados como csv", tela 31)
- Tocar nele abre uma folha "Exportar <exercício>" com duas escolhas: "O período da tela (3 meses)" e "Todo o histórico"; depois "Exportar" e "Cancelar". (aprovado na tela 31)
- O arquivo tem uma linha por série feita, com as colunas `data; ficha; variacao; posicao_no_treino; exercicio; serie; tipo; carga_kg; repeticoes; tempo_s`, ponto e vírgula como separador e vírgula decimal. (aprovado na tela 31) Aquecimento e trabalho entram, com o tipo escrito; séries não feitas não entram. Um treino em que só o aquecimento do exercício foi feito não entra no arquivo: o exercício não foi feito naquele treino. (proposta, pela regra de que só série de trabalho conta) Nome do arquivo: o do exercício em minúsculas, sem acentos e com hifens, mais a data do dia (`supino-reto-2026-12-01.csv`). (proposta) O arquivo sai em UTF-8 com a marca de início que as planilhas em português esperam, com quebra de linha CRLF e data no formato `26/11/2026`. Um nome de ficha, variação ou exercício que comece com `=`, `+`, `-` ou `@` sai com um apóstrofo na frente, para a planilha mostrar o nome em vez de tentar calcular uma fórmula. (proposta, decidida na construção em 01/12/2026)
- O arquivo sai pelo painel de compartilhar do Android: quem escolhe o destino é o usuário. O app continua sem internet e sem conta. (aprovado na tela 31)
- Depois de exportar não há toast: o painel do Android já é o retorno. Se der erro ao gerar o arquivo, aparece o toast de erro. (proposta)
- Exige duas bibliotecas novas, as duas da Expo: `expo-file-system` (gravar o arquivo) e `expo-sharing` (abrir o painel). Foram mostradas ao usuário na tabela de costume em 01/12/2026, junto com o pedido do exportar. (proposta: tratadas como aprovadas com o exportar; avisar o usuário)

## O que já estava desenhado e muda por causa da 0.4.0

- Títulos de treino usam o nome da variação quando ela tem um ("Ficha A, Foco peito"), pelas funções de título que o app já tem. (decidido na 0.4.0)
- Séries são desenhadas como halteres deitados; o tempo, na tabelinha sob os halteres, em relógio. (decidido na 0.4.0)
- A análise de um treino mostra os exercícios na ordem em que foram feitos. (proposta)
- Séries por tempo aparecem na análise de um treino com o seu tempo e ficam fora da soma do trabalho, com uma linha que diz isso. (proposta)

## Fica de fora

- Gráfico em barras para a carga, ou em linha para o trabalho; uma linha por posição no gráfico; filtro de posição no gráfico.
- Exportar todos os exercícios de uma vez, exportar treinos inteiros, importar dados.
- Manter a tela acesa durante o cronômetro continua pendente da escolha do usuário (`expo-keep-awake`); não faz parte das análises.

## Caminhos considerados

1. **Evolução na aba Exercícios, com um lápis para o cadastro** (o desenho original, tela 07). Descartado pelo usuário: mistura cadastro e análise.
2. **Evolução na aba Análises, com gráficos e números na mesma tela rolando** (tela 32, "jeito 1"). Tudo à vista, mas a tela fica comprida.
3. **Evolução na aba Análises, com uma chave pequena entre gráficos e números (escolhido).** Cada visão fica curta; a chave, pequena, fica na barra de cima, ao lado do exportar, e o nome comprido ganha a largura toda.

Para a ordem dos exercícios no gráfico: marcar a posição em cada treino (escolhido, opção A), filtrar por posição, ou uma linha por posição. O usuário ficou com a marca em cada treino e pediu a visão em números para comparar com as setas.

## Para quem for construir

- O plano da entrega 4 (`../plans/2026-11-30-fit-track-entrega-4-analises.md`) foi escrito antes das entregas 3 e 3b e antes desta conversa: precisa ser refeito contra o código da versão 0.4.0 e contra este documento.
- As regras de cálculo (trabalho, evolução, posição, diferenças, resumo por posição, linhas do CSV) ficam em `src/domain/`, sem banco e sem tela, com testes; as consultas, em `src/db/repositories/`.
- A posição usa a hora da primeira série concluída de cada exercício do treino; o repositório já lê as séries com `completedAt`.
- Nada aqui muda o banco: nenhuma migração.
- As setas reutilizam o desenho da linha "última vez" do cartão da série (`LastTimeRow`, `colors.up`, `colors.danger`).

## Confirmado depois de construído

Pontos que o plano decidiu por conta própria e que o usuário confirmou em 02/12/2026, vendo as telas da versão 1.0.0 no emulador:

- Os dois gráficos da evolução abrem com o treino mais recente selecionado e a etiqueta "dd/mm: valor" à mostra; tocar em outro ponto ou barra troca a etiqueta nos dois. (decidido: "Fica assim")
- A linha da maior carga tem folga em cima e embaixo (com cargas entre 70 e 75 kg, o eixo vai de 60 a 80). (decidido: "Com folga")
- No gráfico de barras, quando o eixo passa de 10.000 kg os números do eixo são escritos "6k" e "12k"; o valor exato fica na etiqueta e na lista. (decidido: "Tudo bem com 12k")
- Os avisos de posição ("mudou de 1º para 2º", "primeira vez nesta posição") olham só os treinos dentro do período mostrado. (decidido: "Só dentro do período")
- Na visão em números, as repetições de cada treino são as da série mais pesada (em empate de carga, a série com mais repetições). (decidido, depois de um exemplo: "deixe como está")
- Um exercício com séries por repetições e por tempo tem o seletor "Repetições | Tempo" sob o período. (decidido: "Fica o seletor")
- A frase do trabalho total compara "que na vez anterior", sem citar a variação. (decidido)
- O ícone de gráfico no alto da tela do treino encerrado, que abre a análise dele, fica. (decidido: "Fica")
- Um grupo muscular só com exercício por tempo fica fora de "Trabalho por grupo muscular" na análise de um treino. (decidido: "Fica assim")
- "Ver as séries deste treino" abre a tela do treino encerrado. (decidido)
- A folha de exportar mostra só "Todo o histórico" quando o período da tela é "Tudo", e apaga a escolha do período quando ele não tem séries. (decidido: "Fica assim")
- No CSV, um nome que comece com `=`, `+`, `-` ou `@` sai com um apóstrofo na frente. (decidido: "Fica o apóstrofo")
- A aba Análises lembra a seção escolhida enquanto o app está aberto. (decidido: "Fica onde deixei")
- O número grande no alto de cada gráfico é sempre o do treino mais recente, mesmo com outro ponto tocado. (decidido: "Deixar como está")

Cinco mudanças pedidas na mesma conversa ficam para a versão seguinte e estão no documento [ajustes depois da 1.0.0](2026-12-02-ajustes-depois-da-1.0-design.md), item 1: a coluna "carga" de um exercício por tempo some quando é tudo zero; as séries por tempo da lista são escritas em relógio; a lista de exercícios das análises ganha os filtros por grupo; o simulador preenche as repetições pela média; e a coluna da tabela de comparação leva a data do treino quando ele não é de hoje.
