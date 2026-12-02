# fit-track — ajustes de uso

Seis mudanças pequenas pedidas pelo usuário em 01/12/2026, depois de usar a versão 0.4.0 no celular (cinco de uma vez e uma sexta ao fim da conversa). São conversadas uma por vez; este documento é preenchido à medida que cada uma é decidida.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar; é construído como está escrito, salvo aviso dele).

Situação: os seis pontos foram conversados e decididos em 01/12/2026. Entram na versão 1.0.0, junto com as análises (decidido: "essas alterações que eu te pedi eu quero nessa versão 1.0"). Plano de construção: `../plans/2026-12-01-fit-track-ajustes-de-uso.md`.

No mesmo dia o usuário aprovou a biblioteca `expo-keep-awake`, para manter a tela acesa enquanto o cronômetro de uma série por tempo está rodando; ela é construída junto com estes ajustes. (decidido: "Sim, pode") Levar os dados de um celular para outro (exportar e importar tudo) foi oferecido e ele respondeu que não precisa. (decidido) Em 02/12/2026 ele confirmou que a tela fica acesa só com o cronômetro rodando, e não durante o treino todo.

## Regra que vale para os pontos 4 e 5: só série de trabalho conta

- Série de aquecimento não é tratada como série de trabalho. Um exercício em que só foram feitas séries de aquecimento **não foi feito**. (decidido em 01/12/2026: "séries de aquecimento não devem ser tratadas como séries de trabalho, séries de trabalho que realmente contam; se eu fizer só séries de aquecimento no exercício significa que eu não fiz o exercício")
- "Exercício feito", neste documento, quer dizer: pelo menos uma série de **trabalho** feita.
- A mesma regra vale nas análises (ver `2026-12-01-analises-design.md`, "A posição" e "Onde ficam as análises").
- Exceção: um exercício que não tem nenhuma série de trabalho (todas as séries são de aquecimento) conta como feito assim que tem uma série feita. O "Próximo" não pergunta nada sobre ele quando tem série feita; quando não tem nenhuma, pergunta, com a linha "Nenhuma série foi feita neste exercício.". Nas análises ele continua de fora, porque não há trabalho a medir. (decidido em 02/12/2026: o usuário escolheu esta regra entre três, depois de a revisão final apontar o caso)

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
- Enquanto a lista de tempos está aberta, a borda do campo e o relógio ficam amarelos (como no quadro 3 da tela 33), e só eles: ao abrir a lista, o campo "Nome" perde o cursor e o destaque, para não ficarem dois campos amarelos ao mesmo tempo. (decidido em 02/12/2026, vendo a captura do emulador: "Só o descanso amarelo")
- O "Descanso padrão" das Configurações também passa a ser escrito `01:30`, igual ao campo da edição da ficha. (decidido em 02/12/2026: "Mudar para 01:30"; a 1.0.0 saiu com ele por extenso, "1 min 30 s")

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
- Desligar com uma variação de nome próprio tira o nome da tela (a variação volta ao rótulo automático e o título do treino volta a ser só o nome da ficha), mas a edição lembra dele enquanto está aberta, como faz com a repetição: ligar a chave de novo devolve o nome. O nome só se perde ao salvar com a chave desligada. (decidido em 02/12/2026: "Lembrar o nome na tela"; a 1.0.0 saiu apagando o nome na hora)
- Por dentro nada muda: a ficha continua tendo pelo menos uma variação gravada; muda só o que a tela mostra. Nenhuma migração. (proposta)
- Uma ficha já cadastrada com mais de uma variação, ou com uma variação de nome próprio, continua mostrando as abas. (proposta)
- A chave fica depois de "Quando ela se repete" e de "Começa em" (quando este aparece), logo acima da lista. Uma ficha "Ficha A" de uma variação só, com a chave ligada, mostra a aba "A", o rótulo automático de hoje, e não "1" como a tela 34. (decidido em 02/12/2026, vendo a captura do emulador: a chave "Fica onde está" e a aba "Como está: C")
- Numa ficha de uma variação só, os avisos ao salvar não citam a variação: "A ficha está sem exercícios.", "Leg press está sem séries." e "Prancha tem um tempo previsto fora do limite." (antes: "A variação 1 está sem exercícios.", "Leg press, na variação 1, está sem séries." e "Prancha, na variação 1, tem um tempo previsto fora do limite."). Com duas ou mais variações, os avisos ficam como estão. (decidido em 02/12/2026: o usuário confirmou como está)

## 3. Ajuste da carga

Pedido: "adicionar opção de ajuste da carga (incluindo incremento de +10 kg)."

- Hoje os botões − e + da carga andam de um passo só, escolhido em Configurações, "Passo da carga": 0,5, 1, 2, 2,5 ou 5 kg. Tocar no número deixa digitar o valor.
- A mudança é só nas Configurações: a lista do "Passo da carga" ganha **10 kg**. (decidido em 01/12/2026: "Só nas Configurações", entre essa opção, um salto maior na tela do treino, ou os dois)
- A tela de registrar série não muda: continua um par de botões, andando do passo escolhido. (decidido, pela mesma escolha)
- Não precisa de tela desenhada: é uma linha a mais numa lista que já existe.

## 4. "Próximo" sem nenhuma série feita

Pedido: "ao clicar em 'Próximo' sem nenhuma série feita no exercício atual, exibir modal perguntando se realmente deseja pular; se confirmar, pular o exercício normalmente (mesmo tendo acionado pelo botão 'Próximo')."

- Na tela de registrar série, tocar em "Próximo" num exercício sem nenhuma série de trabalho feita abre uma janela de confirmação. (decidido)
- A janela é a mesma do "Pular exercício" do lápis: título "Pular <exercício>?", com a linha "Nenhuma série de trabalho foi feita neste exercício.", e os botões "Cancelar" e "Pular". (decidido: "Pular ou Cancelar", entre isso e uma terceira saída "Só ver o próximo"; a linha de texto é proposta)
- "Pular" faz o mesmo que o pular do lápis: o exercício fica marcado como pulado, riscado no resumo, e a tela vai para o seguinte. (decidido)
- "Cancelar" fecha a janela e a tela fica no exercício. (decidido)
- Consequência aceita: o "Próximo" deixa de servir para passar adiante sem fazer série nem pular. Para fazer fora de ordem usa-se o resumo do treino (tocar no exercício, ou reordenar); um exercício pulado continua podendo ser retomado pelo resumo. (decidido, ao escolher sem a terceira saída)
- Só uma série de trabalho feita faz o "Próximo" não perguntar; com apenas aquecimento feito, ele pergunta. (decidido, pela regra de que só série de trabalho conta; substitui a proposta anterior, que aceitava qualquer série)
- "Anterior" nunca pergunta. "Encerrar treino", que ocupa o lugar do "Próximo" quando tudo está feito, não muda. (proposta)
- Num treino encerrado aberto para correção (pelo calendário), o "Próximo" nunca pergunta: anda como hoje, porque um treino encerrado não tem pulo e marcar pulado depois do fato reescreveria o que aconteceu. (decidido em 02/12/2026: o usuário confirmou como está)
- A linha "Nenhuma série de trabalho foi feita neste exercício." aparece também na janela do pular do lápis quando o exercício não está feito; com série de trabalho feita, a janela do lápis fica como hoje, sem a linha. (decidido em 02/12/2026: o usuário confirmou como está)
- Não precisa de tela desenhada: a janela já existe no app.

## 5. Dia do calendário: só o que foi feito

Tela de referência: [35-dia-so-com-o-feito](telas/35-dia-so-com-o-feito.html).

Pedido: "ao visualizar um dia no calendário, exibir apenas as séries/treinos realmente executados, ocultando as séries planejadas que não foram feitas."

- Hoje, na visão de dia, um treino encerrado mostra todos os exercícios e todas as séries: as feitas, as previstas que não foram feitas (halteres vazados) e os exercícios pulados ou em que nada foi feito.
- O caso que motivou o pedido: "eu tinha configurado série de aquecimento para um exercício mas eu não fiz e eles ficaram aparecendo lá na lista, eles não devem aparecer se eu não fiz". (decidido)
- Passa a mostrar só as séries feitas, e só os exercícios feitos, isto é, com pelo menos uma série de trabalho feita. Num exercício feito, o aquecimento que foi feito aparece junto. Um exercício em que só o aquecimento foi feito não aparece na lista: vai para o cartão dos não feitos. (decidido, com a regra de que só série de trabalho conta)
- Os exercícios não feitos ficam num cartão recolhido no fim da lista, "2 exercícios não feitos", que se expande no lugar ao ser tocado, como o cartão de versão do histórico de alterações da ficha; tocar de novo recolhe. (forma do cartão decidida em 01/12/2026: "poderiam abrir como aquele elemento que expande") (decidido em 01/12/2026: "os exercícios não feitos poderíamos ter um botão ou algo pra mostrar a lista dos exercícios não feitos, mas a princípio eles não deveriam aparecer"; tela 35, terceira fileira) A lista aberta traz o nome, a etiqueta do grupo e o motivo: "pulado", "não feito" ou, quando só o aquecimento foi feito, "só aquecimento" (este terceiro texto é proposta); o nome do exercício pulado não vem riscado (decidido: "não precisa cortar o nome do exercício"). Tocar num deles abre o exercício, como hoje. O botão abre recolhido e não aparece quando todos os exercícios têm série feita. (proposta)
- As séries não feitas de um exercício que teve outras feitas não aparecem em lugar nenhum do dia; continuam à vista ao abrir o exercício. (proposta)
- Aprovado pelo usuário em 01/12/2026, na forma da terceira fileira da tela 35 ("perfeito, assim está ótimo").
- A tela "Treino concluído" (a que abre ao encerrar o treino e ao tocar no nome da ficha no dia) usa hoje a mesma lista e segue a mesma regra: só o feito, com o cartão dos não feitos. (decidido em 02/12/2026: "Igual ao dia")
- Vale para treinos encerrados, concluídos ou não. O treino em andamento, os dias futuros e os dias com falta não mudam. (proposta)
- Para completar ou corrigir um treino encerrado, abre-se o exercício (tocando nele no dia, ou no cartão dos não feitos): a tela do exercício continua mostrando todas as séries previstas. (proposta)
- Um treino encerrado sem nenhum exercício feito (por exemplo, um treino lançado em data passada e ainda não preenchido) mostra o cabeçalho, a linha "Nenhum exercício feito." e o cartão dos não feitos. (proposta)
- Um exercício pulado que teve série de trabalho feita (o lápis deixa pular com série feita) é um exercício feito: aparece na lista com as séries feitas, sem riscar e sem a marca de pulado. (decidido em 02/12/2026: o usuário confirmou como está)
- Um exercício pulado sem série de trabalho feita é "pulado" no cartão, mesmo com o aquecimento feito: o pulo vence o "só aquecimento". (decidido em 02/12/2026: o usuário confirmou como está)
- As linhas do cartão dos não feitos abrem o exercício, qualquer que seja o motivo, inclusive o "pulado" (hoje um exercício pulado não abre no dia nem no treino encerrado). (decidido em 02/12/2026: o usuário confirmou como está)
- Com um só exercício não feito, o cartão diz "1 exercício não feito", no singular. (proposta, do plano)

## 6. A repetição da ficha esquece o que estava marcado ao trocar de tipo

Pedido, nas palavras do usuário: "quando edita uma ficha cadastrada e muda o descanso de dias da semana para tempo de descanso e volta pra dia da semana a marcação que existia some, e acho que o mesmo acontece no caso de dias de descanso".

- Conferido no código: em "Quando ela se repete", trocar de "Dias da semana" para "Descanso em dias" e voltar apaga os dias marcados; trocar de "Descanso em dias" para "Dias da semana" e voltar faz o número de dias voltar para 3. É um defeito. (decidido: deve parar de acontecer)
- Enquanto a tela de edição está aberta, cada tipo guarda o que tinha: voltar a "Dias da semana" traz de volta os dias que estavam marcados, e voltar a "Descanso em dias" traz de volta o número que estava escolhido. (decidido para os dias da semana; o mesmo para os dias de descanso é proposta, pela frase dele)
- Só o tipo que está escolhido ao salvar é gravado; o outro é esquecido ao sair da tela. Um tipo que a ficha nunca teve começa como hoje: nenhum dia marcado, ou 3 dias de descanso. (proposta)
- Não precisa de tela desenhada: nada muda na aparência.
