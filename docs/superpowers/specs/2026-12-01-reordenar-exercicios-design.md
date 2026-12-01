# fit-track — mudar a ordem dos exercícios no treino

Desenho curto de uma mudança pequena, pedida pelo usuário em 01/12/2026. Entra junto com as outras duas modificações (nome próprio das variações e exercício por tempo), antes da entrega 4.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar).

Situação: comportamento decidido na conversa. Falta o desenho das duas telas com a alça de arrastar, para o usuário ver antes da construção.

## Por quê

Num dia o usuário pode querer fazer os exercícios da ficha em outra ordem: o aparelho está ocupado, ou ele quer priorizar um exercício. Hoje a ordem do treino é sempre a da ficha. (decidido)

## O que muda

- Na tela **Conferir o treino**, antes de iniciar, os exercícios podem ser arrastados para outra ordem, e o treino começa nessa ordem. (decidido)
- Na tela **Resumo do treino**, com o treino em andamento, os exercícios também podem ser arrastados, a qualquer momento. (decidido)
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
- Na evolução de um exercício, cada treino mostra a posição ("3º do treino") e o app destaca quando ela mudou em relação à vez anterior. Um filtro permite ver só os treinos em que o exercício estava na mesma posição. (proposta, a desenhar junto com o plano da entrega 4)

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
- No resumo, cada exercício é um bloco alto, com a fileira de halteres que desliza para os lados: a alça de arrastar não pode disputar o gesto com essa fileira.
- A posição usada nas análises é calculada na leitura, a partir dos horários das séries; não é um campo novo.
