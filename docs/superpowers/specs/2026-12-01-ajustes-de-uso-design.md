# fit-track — cinco ajustes de uso

Cinco mudanças pequenas pedidas pelo usuário em 01/12/2026, depois de usar a versão 0.4.0 no celular. São conversadas uma por vez; este documento é preenchido à medida que cada uma é decidida.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar; é construído como está escrito, salvo aviso dele).

Situação: em conversa. Nada daqui faz parte da entrega 4 (análises); a construção vem depois dela, numa versão seguinte à 1.0.0, salvo aviso do usuário. (proposta)

## 1. Descanso entre séries, na montagem da ficha

Tela de referência: [33-descanso-entre-series](telas/33-descanso-entre-series.html), segunda fileira.

- O campo continua sendo uma escolha numa lista, como hoje. (decidido: "pode ser igual o da A com um select")
- O campo mostra um ícone de relógio antes do tempo. (decidido)
- O tempo é escrito em minutos e segundos, com dois dígitos de cada lado: `01:30`. (decidido, opção A da tela 33)
- Vazio, o campo mostra `--` no lugar de "não definido"; na lista, a primeira linha é `--` e tira o descanso. (decidido para o campo; a linha da lista é proposta)
- A lista fica com cinco tempos: 01:00, 01:30, 02:00, 02:30 e 03:00. Saem os menores que um minuto (00:30 e 00:45). (decidido: "pode retirar as opções menores que 1 min"; o 02:30 e o 03:00, que ele pediu, já faziam parte da lista)
- Uma ficha que já tenha 30 ou 45 segundos gravados continua com esse tempo, mostrado como `00:30` ou `00:45`, até o usuário escolher outro; a lista só não o oferece mais. (proposta)
- O que não muda: o valor gravado (segundos), as fichas já cadastradas e os outros lugares que escrevem o descanso por extenso (o histórico de alterações da ficha e a ficha arquivada continuam com "1 min 30 s"). (proposta)

Caminhos considerados: digitar o tempo em minutos e segundos (opção A da tela 33), digitar só os segundos (opção B) e manter a lista com a escrita nova (escolhido). O usuário preferiu a lista: é um toque, e os tempos que ele usa já estão nela.

## 2. Variação da ficha: desabilitar a ativação automática

A conversar. Pedido, nas palavras do usuário: "Variação da ficha: desabilitar a ativação automática."

## 3. Ajuste da carga

A conversar. Pedido: "adicionar opção de ajuste da carga (incluindo incremento de +10 kg)."

## 4. "Próximo" sem nenhuma série feita

A conversar. Pedido: "ao clicar em 'Próximo' sem nenhuma série feita no exercício atual, exibir modal perguntando se realmente deseja pular; se confirmar, pular o exercício normalmente (mesmo tendo acionado pelo botão 'Próximo')."

## 5. Dia do calendário: só o que foi feito

A conversar. Pedido: "ao visualizar um dia no calendário, exibir apenas as séries/treinos realmente executados, ocultando as séries planejadas que não foram feitas."
