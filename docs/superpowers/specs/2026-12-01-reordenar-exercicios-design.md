# fit-track — mudar a ordem e os exercícios do treino em andamento

Desenho curto de uma mudança pequena, pedida pelo usuário em 01/12/2026. Entra junto com as outras duas modificações (nome próprio das variações e exercício por tempo), antes da entrega 4.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar).

Situação: telas aprovadas pelo usuário em 01/12/2026, em `telas/22-reordenar-exercicios` (terceira versão: a primeira só arrastava; na segunda ele pediu o modo de edição no resumo; na terceira, que o modo de edição também deixe trocar, tirar e adicionar, com "Salvar alterações"). As regras ainda marcadas como "proposta" serão construídas como estão, salvo aviso dele.

## Por quê

Num dia o usuário pode querer fazer os exercícios da ficha em outra ordem: o aparelho está ocupado, ou ele quer priorizar um exercício. Hoje a ordem do treino é sempre a da ficha. (decidido)

## O que muda

- Na tela **Conferir o treino**, antes de iniciar, os exercícios podem ser arrastados para outra ordem, e o treino começa nessa ordem. (decidido)
- Na tela **Resumo do treino**, com o treino em andamento, os exercícios também podem ser arrastados, a qualquer momento. (decidido)
- No resumo o arrastar acontece num modo de edição: ao lado do botão de pausar há um botão de editar. Com ele desligado, o resumo é o de hoje e não mostra alça nenhuma. Com ele ligado, os exercícios aparecem em linhas curtas, como na "Conferir o treino", cada uma com a alça, e é ali que se arrasta. (decidido em 01/12/2026, ao ver a tela `telas/22-reordenar-exercicios`)
- O modo de edição começa desligado toda vez que o resumo abre. (proposta)
- Com o editar ligado, o botão de baixo deixa de ser "Continuar" e passa a ser "Salvar alterações". (decidido em 01/12/2026) As mudanças feitas no modo de edição só valem depois de salvar: "Salvar alterações" grava tudo de uma vez e volta ao resumo normal, já com o botão "Continuar". (decidido em 01/12/2026)
- Com o editar ligado, o lápis fica destacado em amarelo. Tocar no lápis de novo sai do modo de edição e desfaz as alterações que não foram salvas. (decidido em 01/12/2026) Voltar pelo botão do celular faz o mesmo. (proposta)
- "Salvar alterações" não mostra toast de sucesso: é uma ação durante o treino, e o resumo já aparece mudado. (decidido em 01/12/2026: toast de sucesso não aparece durante o treino) Se der erro, aparece o toast de erro com "Copiar log", como em todo o app.
- Com o editar ligado, dá para fazer no resumo o mesmo que na "Conferir o treino": mudar a ordem, trocar um exercício por outro, tirar um exercício e adicionar exercícios. Cada linha curta traz a alça, o botão de trocar e o botão de tirar. (decidido em 01/12/2026: o usuário viu o lápis e disse que um botão de editar deveria deixar mudar os exercícios, não só a ordem)
- Trocar e tirar só valem para um exercício que ainda não tem série feita; num exercício com série feita os dois botões não aparecem, e ele só muda de lugar. (proposta; trocar já funciona assim hoje, pelo botão "Trocar exercício" da tela de registrar série, que continua existindo)
- Tirar não pede confirmação, como na "Conferir o treino", e vale só para aquele treino. O treino não pode ficar sem exercício: no último que resta o botão de tirar não aparece. (proposta)
- Tirar o exercício em andamento passa o treino para o exercício seguinte da lista, ou para o anterior quando ele era o último. (proposta)
- "Adicionar exercício" continua no fim da lista, com o editar ligado ou desligado, como já é hoje. (proposta)
- "Pular", na tela de registrar série, continua existindo e é outra coisa: o exercício pulado fica na lista, riscado; o tirado sai do treino. (proposta)
- Qualquer exercício pode mudar de lugar, inclusive um que já foi feito. O que já foi registrado continua com o exercício. (decidido)
- A ordem nova vale só para aquele treino. A ficha cadastrada não muda. (decidido)
- O gesto é o mesmo da edição da ficha: segurar a alça à esquerda do exercício e arrastar. (proposta; é o gesto que o app já tem e a tela `telas/05-fichas` aprovou)

## Consequências

- "Anterior" e "Próximo", na tela de registrar série, seguem a ordem nova. (proposta)
- O exercício em andamento continua sendo o mesmo depois de arrastar; só a posição dele na lista muda. (proposta)
- Exercício pulado também pode ser arrastado. (proposta)
- Como a tela de lançar treino em data passada é a própria "Conferir o treino", o arrastar vale nela também. (proposta)

## Nas análises (entrega 4)

Esta parte NÃO é construída agora. O usuário pediu em 01/12/2026 para conversar de novo sobre ela quando a entrega 4 chegar, porque a análise da evolução pela ordem dos exercícios nasce junto com as outras análises. O que segue é o ponto de partida dessa conversa.

A carga e as repetições de um exercício dependem de quando ele entra no treino: um exercício feito primeiro não se compara de igual para igual com o mesmo exercício feito por último. O usuário quer poder levar isso em conta ao analisar. (decidido)

- Cada treino registra em que posição cada exercício foi feito. (decidido)
- A posição que conta é a ordem em que os exercícios foram de fato feitos. (decidido em 01/12/2026) Ela é tirada do horário da primeira série concluída de cada exercício; num treino lançado em data passada, sem horários reais, vale a ordem da lista. (proposta)
- Na evolução de um exercício, cada treino da lista mostra a posição ("1º", "3º") e o app destaca quando ela mudou em relação à vez anterior ("mudou de 3º para 1º"); nos gráficos, os treinos feitos fora da posição de sempre aparecem vazados. (decidido em 01/12/2026: opção A da tela `telas/29-evolucao-pela-ordem`)
- Os dois gráficos ficam como eram, sem troca de formato: linha para a maior carga por treino e barras para o trabalho por treino. (decidido em 01/12/2026: "o gráfico de barra é pra trabalho e de linha pra peso e não precisa mudar eles"; é o quadro "Opção A completa" da segunda fileira da tela 29)
- O usuário pediu também uma tela para analisar a evolução em números, sem gráfico, com setas para cima e para baixo. O desenho está em `telas/30-evolucao-em-numeros` (comparação com a vez anterior ou com a mesma posição, e resumo por posição), aguardando ele dizer o que fica. (pedido em 01/12/2026)

## Fica de fora

- Mudar a ordem dos exercícios de um treino já encerrado.
- Guardar a ordem do dia como a nova ordem da ficha.

## Caminhos considerados

1. **Arrastar com a alça, como na edição da ficha (escolhido).** O componente já existe no app, não precisa de biblioteca nova e o gesto já é conhecido do usuário.
2. **Botões de subir e descer em cada exercício.** Mais simples de acertar com o dedo, mas ocupa espaço numa tela que já tem a fileira de halteres e a tabela em cada exercício, e fica diferente do resto do app.
3. **Um modo "reordenar" separado**, aberto por um botão, mostrando só os nomes. Evitaria arrastar sem querer, mas é um passo a mais para algo que deve ser rápido no meio do treino.

## Para quem for construir

- O treino já tem a sua própria lista de exercícios, com a posição de cada um; reordenar regrava só essas posições, numa transação. Não precisa de migração.
- A posição do exercício em andamento precisa acompanhar o exercício, não o número.
- O modo de edição do resumo trabalha num rascunho em memória, como a "Conferir o treino" (`useReviewDraft`): nada é gravado até "Salvar alterações", que aplica ordem, trocas, retiradas e adições numa única transação.
- Trocar e adicionar no treino em andamento já existem no repositório (`replaceWorkoutExercise`, `addWorkoutExercises`); falta o de tirar, que apaga o exercício e as suas séries previstas numa transação, recusa quando há série feita ou quando é o último, e acerta as posições e o exercício em andamento.
- No resumo, o arrastar só existe no modo de edição, em que cada exercício é uma linha curta sem a fileira de halteres; assim a alça não disputa o gesto com a fileira, que desliza para os lados.
- A posição usada nas análises é calculada na leitura, a partir dos horários das séries; não é um campo novo.
