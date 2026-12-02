# fit-track — cinco ajustes de uso

Cinco mudanças pequenas pedidas pelo usuário em 01/12/2026, depois de usar a versão 0.4.0 no celular. São conversadas uma por vez; este documento é preenchido à medida que cada uma é decidida.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar; é construído como está escrito, salvo aviso dele).

Situação: em conversa. Nada daqui faz parte da entrega 4 (análises); a construção vem depois dela, numa versão seguinte à 1.0.0, salvo aviso do usuário. (proposta)

## 1. Descanso entre séries, na montagem da ficha

Tela de referência: [33-descanso-entre-series](telas/33-descanso-entre-series.html), segunda fileira.

- Por quê: "o que estava me incomodando era quando não estava definido aparecia um texto e não dava pro usuário entender que era tempo". (decidido)
- O campo continua sendo uma escolha numa lista, como hoje. (decidido: "pode ser igual o da A com um select")
- O campo mostra um ícone de relógio antes do tempo. (decidido)
- O tempo é escrito em minutos e segundos, com dois dígitos de cada lado: `01:30`. (decidido, opção A da tela 33)
- Vazio, o campo mostra `__:__` no lugar de "não definido", em cor apagada. (decidido: "o placeholder vai ser __:__")
- A lista não tem linha de "não definido" nem de `--`. (decidido: "remova a opção --") Consequência: depois de escolher um tempo não há como voltar ao campo vazio; só uma ficha nova, ou uma que nunca teve descanso, mostra `__:__`. (proposta)
- A lista fica com cinco tempos: 01:00, 01:30, 02:00, 02:30 e 03:00. Saem os menores que um minuto (00:30 e 00:45). (decidido: "pode retirar as opções menores que 1 min"; o 02:30 e o 03:00, que ele pediu, já faziam parte da lista)
- Uma ficha que já tenha 30 ou 45 segundos gravados continua com esse tempo, mostrado como `00:30` ou `00:45`, até o usuário escolher outro; a lista só não o oferece mais. (proposta)
- O que não muda: o valor gravado (segundos), as fichas já cadastradas e os outros lugares que escrevem o descanso por extenso (o histórico de alterações da ficha e a ficha arquivada continuam com "1 min 30 s"). (proposta)

Caminhos considerados: digitar o tempo em minutos e segundos (opção A da tela 33), digitar só os segundos (opção B) e manter a lista com a escrita nova (escolhido). O usuário preferiu a lista: é um toque, e os tempos que ele usa já estão nela.

## 2. Variação da ficha: desabilitar a ativação automática

Tela de referência: [34-variacoes-so-quando-ligadas](telas/34-variacoes-so-quando-ligadas.html).

Pedido, nas palavras do usuário: "Variação da ficha: desabilitar a ativação automática."

- O que incomoda: toda ficha já nasce com a "variação 1", e a fileira de abas de variação e o campo "Nome desta variação" aparecem sempre, mesmo quando a ficha não tem variação nenhuma. A ficha deve começar sem variações, e elas só aparecem se o usuário quiser. (decidido em 01/12/2026, ao escolher "As variações sempre ligadas" entre as três leituras do pedido)
- Não é a troca de variação a cada treino nem a variação nova que nasce como cópia: essas duas continuam como estão. (decidido, pela mesma escolha)
- Como se liga: por uma chave na edição da ficha, chamada "Variação de ficha". (decidido: "eu gostei da opção B", tela 34; o nome da chave é dele: "coloque variação de ficha")
- Chave desligada: a tela mostra só "Exercícios" e a lista. É como toda ficha nova começa. (decidido)
- Chave ligada: sob o título "Variações de ficha" (no lugar de "Variações e exercícios") aparecem as abas, o "+" e o campo "Nome desta variação", como hoje. (decidido: "dentro, quando está aberto, coloque variações de ficha")
- A chave não é gravada: ela abre ligada quando a ficha tem mais de uma variação ou uma variação de nome próprio, e desligada nos outros casos. Ligar, não mexer em nada e salvar deixa a ficha como estava. (proposta)
- Desligar só é possível com uma variação só; com mais de uma, o toque na chave mostra o aviso azul "Apague as outras variações para desligar." e nada muda. (proposta)
- Desligar com uma variação de nome próprio apaga esse nome: a variação volta ao rótulo automático e o título do treino volta a ser só o nome da ficha. (proposta)
- Por dentro nada muda: a ficha continua tendo pelo menos uma variação gravada; muda só o que a tela mostra. Nenhuma migração. (proposta)
- Uma ficha já cadastrada com mais de uma variação, ou com uma variação de nome próprio, continua mostrando as abas. (proposta)

## 3. Ajuste da carga

A conversar. Pedido: "adicionar opção de ajuste da carga (incluindo incremento de +10 kg)."

## 4. "Próximo" sem nenhuma série feita

A conversar. Pedido: "ao clicar em 'Próximo' sem nenhuma série feita no exercício atual, exibir modal perguntando se realmente deseja pular; se confirmar, pular o exercício normalmente (mesmo tendo acionado pelo botão 'Próximo')."

## 5. Dia do calendário: só o que foi feito

A conversar. Pedido: "ao visualizar um dia no calendário, exibir apenas as séries/treinos realmente executados, ocultando as séries planejadas que não foram feitas."
