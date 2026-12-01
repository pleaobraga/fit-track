# fit-track — exercício medido por tempo

Desenho de uma mudança para construir depois das quatro entregas. Tela de referência: [telas/21-exercicio-por-tempo](telas/21-exercicio-por-tempo.html), aprovada pelo usuário em 01/12/2026.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar).

Situação: telas aprovadas. O usuário pediu em 01/12/2026 que esta mudança seja construída ANTES da entrega 4 (análises), logo depois da entrega 3. As regras ainda marcadas como "proposta" serão construídas como estão, salvo aviso dele. Antes de escrever o plano, este documento passa por uma leitura de quem vai construir.

## Por quê

Hoje toda série guarda uma carga e um número de repetições. Em exercícios como a prancha o que se mede é quanto tempo a pessoa aguentou (o exemplo do usuário: 50 s). Ele quer registrar isso, e quer poder fazer uma série por tempo mesmo num exercício que normalmente é por repetições, porque um dia o treino pode ser diferente. (decidido)

## O que muda

### Cadastro do exercício

- O cadastro ganha "Como se mede", com duas opções: "Repetições" e "Tempo". Todo exercício é por repetições, a não ser que se escolha "Tempo". (decidido, quadro 1)
- É a medida com que o exercício vem em toda ficha e em todo treino. (decidido)

### Ficha

- As séries previstas seguem a medida do cadastro: num exercício por tempo, onde hoje se prevê o número de repetições prevê-se o tempo, em segundos. A carga continua existindo, para quem faz o exercício com peso; com zero, é só o peso do corpo. (decidido, quadro 2)
- Na ficha não se escolhe medida série a série. (decidido: "a princípio elas seguem o mesmo padrão e troca no treino")

### Treino: a série por tempo

O cartão da série por tempo tem duas etapas, primeiro o tempo e depois a carga. (decidido, quadros 3 a 6)

1. **Começo.** O cartão mostra só o cronômetro em "0:00", o botão "Iniciar cronômetro" e o atalho "digitar o tempo". A carga e o botão "Concluir série" não aparecem.
2. **Cronômetro rodando.** O cartão mostra o tempo correndo e o botão "Parar". Mais nada.
3. **Digitando.** "Digitar o tempo" abre o teclado numérico do app, sem a tecla de vírgula. "OK" guarda o tempo.
4. **Tempo marcado.** Ao parar o cronômetro ou confirmar o tempo digitado, o cartão passa a mostrar o tempo e a carga, cada um com os seus botões de ajuste (tempo de 5 em 5 segundos, carga pelo passo configurado), e o botão "Concluir série". O tempo ainda pode ser corrigido pelos botões ou tocando no número. (ajuste e digitação: decidido; "serve, mas quero poder digitar também")

O cartão não traz frases de dica nessas telas. (decidido)

### Treino: trocar a medida de uma série

- Na tela de registrar série, a unidade ao lado do número é um seletor: "reps" ou "s", com uma setinha. Tocar nela abre a folha "Como medir esta série", com "Repetições" e "Tempo (segundos)". (decidido, quadros 7 e 8)
- A troca vale só para aquela série, naquele treino. As outras séries do exercício continuam como estavam, a série seguinte pode voltar à outra medida, e o cadastro do exercício não muda. (decidido)
- Trocar uma série para tempo faz o cartão abrir no cronômetro (etapa 1). Trocar de volta para repetições devolve o cartão de repetições, com o número que já vinha preenchido. (decidido, quadro 9)
- O seletor aparece no começo, ao lado do "0:00", e depois de o tempo estar marcado. Não aparece com o cronômetro rodando nem enquanto se digita o tempo: nesses dois momentos não dá para trocar de medida. (decidido)

### Tabela, resumo e demais telas

- Na tabelinha sob os halteres, cada série mostra o seu próprio cabeçalho: "carga | reps" ou "carga | tempo". Num mesmo exercício podem conviver os dois. (decidido, quadros 9 e 10)
- O resumo do treino, o treino encerrado e a visão de dia do calendário usam a mesma tabela. (decidido)

## Regras propostas

- **Como o tempo é escrito:** "45 s" abaixo de um minuto; "1 min 10 s" a partir de um minuto; o cronômetro correndo como "0:32". (proposta, como está na tela 21)
- **O tempo na tabelinha sob os halteres:** sempre em formato de relógio, minutos e segundos ("0:15", "1:18", "2:00"), sem o "s". (decidido em 01/12/2026: o plano escrevia "50 s" abaixo de um minuto e "1:10" acima, e o usuário, ao saber, escolheu "sempre com relógio") No cartão da série o tempo continua em segundos, como se digita.
- **Limites:** de 1 segundo a 99 min 59 s. (proposta)
- **O cronômetro conta pelo relógio, não pela tela:** se o celular bloquear ou o app for para o fundo, ao voltar o tempo está certo. Enquanto ele roda, a tela não apaga sozinha. (decidido em 01/12/2026: o usuário aprovou a regra; manter a tela acesa pode exigir uma biblioteca nova, a escolher com ele pela tabela de costume, e se ele não estiver por perto o cronômetro é entregue sem isso, com a tela acesa como pendência)
- **Sair da tela com o cronômetro rodando** (ir a outro exercício, ao resumo, pausar o treino) cancela a contagem, sem gravar nada. (decidido em 01/12/2026)
- **Trocar de volta para repetições** descarta um tempo já marcado e ainda não concluído naquela série. (proposta, dita ao usuário em 01/12/2026)
- **O que vem preenchido:** a carga segue as regras de hoje. O tempo não vem preenchido, porque é medido na hora; ao abrir "digitar o tempo", o teclado começa com o tempo da última vez ou o previsto na ficha, e o primeiro dígito substitui. (proposta)
- **Comparação com a última vez:** a coluna da última vez mostra o tempo da série equivalente se ela também foi por tempo; se foi por repetições, um traço. (proposta)
- **Corrigir uma série por tempo já feita** abre o cartão na etapa 4, com o tempo e a carga gravados. (proposta)
- **Mudar "Como se mede" de um exercício que já foi usado** é permitido e vale dali em diante: cada série guarda a medida com que foi feita, então o passado não muda. (proposta)
- **Nas análises:** a evolução de um exercício por tempo mostra o maior tempo e o tempo total por treino, no lugar de carga e repetições; séries por tempo não entram no total de "trabalho" (carga vezes repetições), e as telas dizem isso; o simulador de trabalho não é oferecido para exercício por tempo; quando o mesmo exercício tem séries das duas medidas, a evolução mostra as duas separadas. (proposta, quadro 11)

## Fica de fora

- Medida série a série na ficha.
- Contagem regressiva, alarme sonoro ou vibração ao atingir um tempo.
- Cronômetro de descanso entre séries (continua fora, como no desenho geral).

## Caminhos considerados

1. **Medida só no cadastro do exercício.** O mais simples: um exercício é sempre de um jeito. Descartado pelo usuário, que quer poder fazer uma série diferente no dia.
2. **Medida no cadastro, com troca série a série no treino (escolhido).** O cadastro dá o padrão e cada série do treino guarda a sua medida.
3. **Medida série a série também na ficha.** Permitiria planejar, por exemplo, a última série sempre por tempo. Deixado de fora por ora, a pedido do usuário.

Para marcar o tempo: só digitar (mais simples de construir) ou cronômetro na tela com a opção de digitar. O usuário escolheu o cronômetro e definiu o fluxo em duas etapas, tempo primeiro e carga depois.

## Para quem for construir

- A medida passa a existir em três lugares: no exercício (o padrão), em cada série prevista da ficha (segue o exercício) e em cada série do treino (pode diferir). O tempo é guardado em segundos inteiros, ao lado das repetições, e uma série tem um ou outro. Entra por uma migração nova que só acrescenta; exercícios, fichas e treinos existentes ficam como "repetições". Nunca editar migração já aplicada: o celular do usuário tem dados reais.
- As regras de pré-preenchimento, de "série equivalente" e de trabalho precisam saber a medida da série. O retrato de versão da ficha e a cópia que o treino recebe ao iniciar passam a carregar a medida e o tempo previsto.
- O cronômetro é estado da tela: guarda a hora em que começou e calcula o tempo decorrido a cada redesenho. Nada é gravado até "Concluir série".
- A tabela sob os halteres passa a receber o cabeçalho por série, em vez de um cabeçalho único.
- As proteções da tela de registro continuam valendo: um toque duplo não grava duas séries, e "Concluir série" grava o que a tela mostra.
