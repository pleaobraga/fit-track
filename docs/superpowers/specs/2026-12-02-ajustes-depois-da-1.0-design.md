# fit-track — ajustes depois da 1.0.0

Seis pedidos do usuário em 02/12/2026, no dia em que a versão 1.0.0 foi liberada, mais oito mudanças pequenas que saíram das respostas dele aos pontos em aberto da 1.0.0. Tudo foi conversado tela a tela, com desenhos que ele viu no navegador e foi corrigindo.

Cada item está marcado como "decidido" (dito pelo usuário, na conversa ou ao aprovar o desenho) ou "proposta" (preenchido pelo Claude, para o usuário confirmar; é construído como está escrito, salvo aviso dele).

Situação: as telas 36 a 40 e este documento foram aprovados por ele em 02/12/2026 ("sim"). Nada disto está construído. A construção é dividida em cinco partes, cada uma com o seu plano em `../plans/`, na ordem da seção "Para quem for construir". A 1.0.0 está na `main`, com o APK em `dist/`, e os dois celulares ainda rodam a 0.4.0.

Telas de referência, todas em `telas/`, com as imagens numeradas dentro de cada página:

- [36-tela-de-execucao](telas/36-tela-de-execucao.html): a tela de registrar série.
- [37-volume-da-semana](telas/37-volume-da-semana.html): a seção nova das análises.
- [38-carga-por-lado](telas/38-carga-por-lado.html): o tipo de carga.
- [39-local-do-treino](telas/39-local-do-treino.html): o local do treino, o menu do exercício e os ajustes do aparelho.
- [40-locais](telas/40-locais.html): os locais fora do treino e a ficha em cada local.

Onde dois desenhos discordam, vale o de número maior: as telas 36 e 38 ainda mostram o lápis no alto da tela de execução e não mostram o botão de menu, que a tela 39 decidiu depois.

## Por quê

- A tela de registrar série tem botões demais ao alcance do polegar: "esconder esses botões durante a execução para limpar a interface e evitar toques acidentais", e o "Concluir série" precisa de "maior destaque". (decidido)
- Nos exercícios articulados e unilaterais ele anota o peso de um lado só, e o volume calculado fica pela metade: quer "facilitar o registro de um único lado na hora do treino, enquanto o sistema dobra o valor internamente". (decidido)
- Ele treina em academias diferentes, por um aplicativo de passe, e "as máquinas podem variar": quer associar o treino a uma academia e guardar "os pesos e ajustes para aquela academia". (decidido)
- Quer ver "o volume total de treino da semana agrupado por grupo muscular". (decidido)

## 1. Oito mudanças pequenas, das respostas aos pontos em aberto

- Com a lista de tempos de descanso aberta, só o campo "Descanso entre séries" fica amarelo: ao abrir a lista, o campo "Nome" perde o cursor e o destaque. (decidido: "Só o descanso amarelo")
- O "Descanso padrão" das Configurações passa a ser escrito `01:30`, como o campo da ficha. (decidido: "Mudar para 01:30")
- A edição da ficha lembra o nome próprio da variação enquanto está aberta: desligar a chave "Variação de ficha" e ligar de novo devolve o nome; ele só se perde ao salvar com a chave desligada. (decidido: "Lembrar o nome na tela")
- Um nome digitado na edição e ainda não salvo também volta ao desligar a chave e ligá-la de novo, não só o nome que já estava salvo. (decidido pelo usuário em 02/12/2026)

- Na visão em números da evolução de um exercício por tempo, a coluna "carga" some quando nenhum treino do período teve carga no exercício; ficam "maior tempo" e "tempo total". Com carga em algum treino, ela aparece. (decidido: "Esconder quando for tudo zero")
- A coluna "carga" sai também do resumo por posição ("carga média") quando nenhum treino do período teve carga. "Teve carga" quer dizer uma série de trabalho com carga maior que zero. (decidido pelo usuário em 02/12/2026)
- Na lista "Treinos com este exercício" de um exercício por tempo, as séries são escritas em relógio, separadas por um ponto ("1:00 · 0:45"); o total continua por extenso ("total 1 min 45 s"). (decidido: "Em relógio")
- Uma série por tempo que tem carga é escrita "10 kg × 0:45". (decidido pelo usuário em 02/12/2026)
- A lista de exercícios da aba Análises ganha, embaixo da busca, a mesma fileira de filtros por grupo muscular da aba Exercícios. Os exercícios arquivados que têm treino continuam aparecendo. (decidido: "Acrescentar os filtros por grupo")
- A fileira tem todos os grupos da aba Exercícios, também os que não têm exercício feito; escolher um grupo sem exercício feito mostra "Nenhum exercício encontrado". (decidido pelo usuário em 02/12/2026)
- No Simulador, "Usar a última sessão de um exercício" preenche as repetições com a média das séries de trabalho, arredondada, no lugar das da série mais pesada: para 70 × 10 e 70 × 8, a combinação fica 2 × 9 × 70 = 1.260 kg, igual ao treino. (decidido: "Pela média das repetições") A carga continua sendo a maior do treino. (proposta)
- A média das repetições arredonda o meio para cima (9,5 → 10). (decidido pelo usuário em 02/12/2026)
- Na tabela de comparação sob os halteres, a coluna do treino aberto leva a data dele ("24/11") quando o treino não é de hoje; num treino de hoje continua "hoje". (decidido: "Pela data do treino")
- Na mesma tabela, um treino em andamento que começou antes da meia-noite mostra a data do começo depois dela, e não "hoje". (decidido pelo usuário em 02/12/2026)

Os três primeiros já estão escritos nos documentos de origem ([ajustes de uso](2026-12-01-ajustes-de-uso-design.md), itens 1 e 2). Os demais pontos em aberto da 1.0.0 foram todos percorridos com ele em 02/12/2026, vendo capturas do emulador, e confirmaram o que está construído; estão marcados como decididos nos documentos de origem ([análises](2026-12-01-analises-design.md), seção "Confirmado depois de construído").

## 2. A tela de registrar série

Tela de referência: 36, opção B, e 39 para o alto da tela e o menu.

### O pé da tela

- "Concluir série" sai de dentro do cartão e passa a ficar preso no pé da tela, maior e com o ícone de visto. (decidido, opção B da tela 36)
- "Anterior" e "Próximo" deixam o pé da tela e viram duas setas pequenas no alto, uma de cada lado de "Exercício 2 de 3". (decidido) A seta da direita continua perguntando antes de pular um exercício não feito, com a regra da 1.0.0; a da esquerda nunca pergunta. Sem exercício anterior ou seguinte, a seta daquele lado não aparece. (proposta)
- Do lado sem exercício anterior ou seguinte fica um espaço vazio no lugar da seta, para "Exercício 1 de 4" não pular de lugar. (decidido pelo usuário em 02/12/2026)
- As setas do alto somem com o teclado de números aberto: o cabeçalho volta a ser o nome do exercício e o número da série, como hoje. (proposta, do plano)
- O pé da tela tem sempre uma única ação, a próxima coisa a fazer (decidido: "gostei da opção B com os botões que se transformam"):
  - série por fazer: "Concluir série";
  - série por tempo antes de marcar o tempo: "Iniciar cronômetro"; com o cronômetro rodando: "Parar"; com o tempo marcado: "Concluir série";
  - corrigindo uma série já feita: "Salvar correção";
  - todas as séries previstas do exercício feitas: "Próximo exercício", com o nome dele embaixo;
  - o treino inteiro feito ou pulado (a condição de hoje para "Encerrar treino"): "Encerrar treino", com a confirmação de hoje.
- "Próximo exercício" leva ao próximo exercício que ainda tem série por fazer e não foi pulado, procurando para a frente e, chegando ao fim, voltando ao começo da lista. Assim, no último exercício já feito, com um anterior ainda por fazer, o botão aponta para esse anterior, e nunca fica sem ação. (proposta)
- Num treino encerrado aberto para correção, com o exercício feito, o pé é "Próximo exercício" para o próximo exercício com série por fazer (dando a volta na lista) ou, quando não há nenhum, "Voltar". (decidido pelo usuário em 02/12/2026)
- Quando todas as séries do exercício estão feitas, o cartão deixa de pedir números e mostra "Séries deste exercício feitas", com o total e um botão "+ Mais uma série". O halter tracejado da barra continua fazendo o mesmo. (proposta, vista por ele no desenho aprovado)
- O total desse cartão é a contagem das séries, "4 de 4 séries", e, num exercício por tempo, também o tempo total ("· tempo total 2 min 15 s"). Não mostra o trabalho, porque o trabalho não aparece nas telas de registro do treino. (decidido pelo usuário em 02/12/2026)
- Com o teclado de números aberto, o pé da tela é o teclado, como hoje. Com o treino pausado, a tela esmaece inteira, como hoje. (proposta)
- Com o teclado de números aberto não há "Concluir série": o pé é só o teclado, e o "OK" vem antes dele. O "OK" grava o número e o pé volta. (decidido pelo usuário em 02/12/2026)
- O pé ignora toques por meio segundo (500 ms) depois de mudar de ação, para um toque duplo não cair na ação nova. A trava vale também quando o pé volta depois que o teclado fecha, para um toque duplo no "OK" não concluir a série. (decidido pelo usuário em 02/12/2026)
- No último exercício, com séries por fazer, o pé mostra "Concluir série"; "Próximo exercício" só aparece quando há um próximo. (proposta)
- "Iniciar cronômetro" é um botão cheio, na cor do tipo do exercício, como "Parar". (decidido pelo usuário em 02/12/2026)
- Numa série já feita que é passada para tempo durante a correção, o pé é "Iniciar cronômetro". (proposta, do plano)
- Tocar de novo na série em correção sai da correção e volta à série da vez. (decidido pelo usuário em 02/12/2026)
- Depois de "+ Mais uma série" não há caminho de volta além de tocar num halter já feito ou nas setas do alto; a tela não ganha um botão para isso. (decidido pelo usuário em 02/12/2026)
- O botão do pé tem 56 de altura, com letra 18 e ícone 20 (era 64, com letra 20); no celular o de 64 ficou grande demais. Tela 41, opção B. (decidido pelo usuário em 02/12/2026)
- Com o treino pausado, o "Continuar" do alto da tela é só o ícone de play, num botão amarelo quadrado de 44 (o leitor de tela ainda diz "Continuar"); com a palavra ele saía da tela no celular. O "Encerrar" segue com a palavra. (decidido pelo usuário em 02/12/2026: "deixe só o ícone", "o ícone de play"; visto no emulador)
- Encerrar um treino não mostra mais o aviso "Treino encerrado": a tela que abre ("Treino concluído" ou "Treino não concluído") já diz. O aviso "Treino descartado" fica, porque ali nenhuma tela abre. (decidido pelo usuário em 02/12/2026: "o toast de treino encerrado não faz sentido"; entra na 1.3.0)
- Com uma folha aberta, um aviso (de erro, de atenção ou de confirmação) aparece no alto da tela, por cima de tudo, sem cobrir a folha; sem folha aberta, continua embaixo como sempre. Antes ele ficava escondido atrás da folha. Tela `telas/47-aviso-sobre-a-folha` (opção B). (decidido pelo usuário em 02/12/2026; entra na 1.3.0)
- A área "Tirar", que aparece ao deslizar um exercício da ficha, é vermelho forte com o ícone e a palavra em branco, como na tela `telas/45-tirar-exercicio-da-ficha`. (decidido pelo usuário em 03/12/2026, vendo o app no emulador)
- Numa série por tempo, depois de parar o cronômetro (ou de digitar o tempo), o cartão mostra o tempo como o cronômetro, em minutos e segundos ("1:02", "0:45"), com o seletor "min ⌄" no lugar de "s ⌄"; −5 e +5 continuam de 5 em 5 segundos. Ao digitar, o teclado enche da direita, como num relógio de micro-ondas: 1 → 0:01, 10 → 0:10, 102 → 1:02. Tela `telas/49-tempo-no-cartao` (opção A, digitar como relógio). (decidido pelo usuário em 03/12/2026: "quero que ele continue como mostra no cronômetro 1:02"; entra na 1.3.1)
- No calendário, na semana, um treino com local mostra, depois do tempo, o alfinete (o mesmo ícone do dia do calendário) e o nome do local, na mesma linha, cortado com "…" se não couber, nunca quebrando a linha; vale também para o treino não concluído e o em andamento; um treino sem local não mostra nada a mais. Tela `telas/50-local-na-semana` (o ícone certo é o do dia). (decidido pelo usuário em 03/12/2026; entra na 1.3.1)
- Trocar o tipo de carga no cartão da série, no treino, não converte o número: 40 continua 40 ao passar para "cada lado", e 20 continua 20 ao passar para "peso total"; ele acerta o número à mão se precisar. A linha "última vez", o número que já vem preenchido de treinos anteriores e as análises continuam convertendo como antes. (decidido pelo usuário em 03/12/2026: "não é pra dividir por dois, o valor continua igual ao que era antes; da mesma forma se eu mudar pra peso total não multiplica por 2, eu ajusto depois o valor se precisar"; entra na 1.3.1)
- Na tabela embaixo dos halteres, em todo lugar onde ela aparece (a tela de registrar série, também com a comparação com a última vez ligada, o resumo do treino, o treino encerrado, o dia do calendário, a remoção de uma série), a carga é sempre a total: uma série anotada "cada lado" aparece com o dobro (20 de cada lado aparece 40). A linha da tabela continua dizendo "carga". (decidido pelo usuário em 03/12/2026: "nas tabelas que mostram o halter e a carga embaixo, sempre coloca a carga total e não a de cada lado, em todos os lugares que ele aparece"; entra na 1.3.1)
- "Cada lado" só muda o exercício que está sendo feito: o cartão da série, o número que já vem preenchido e a linha "última vez" ficam por lado. Nas Análises tudo é a carga total: na evolução de um exercício, a maior carga, o gráfico, a lista dos treinos com este exercício e a análise do treino. Sai a linha "carga de cada lado; o trabalho conta os dois lados". O simulador continua no tipo do exercício, porque nele se digita a carga do jeito que se vai fazer. O CSV continua com o número anotado e a coluna do tipo. (decidido pelo usuário em 03/12/2026: "se o usuário escolheu marcar a carga como de cada lado, a única diferença vai ser na hora de mostrar a comparação para ele no exercício que ele está fazendo [...] mas as tabelas e comparações nos outros locais sempre usam a carga total"; e, ao escolher, "Tudo total, menos o simulador"; entra na 1.3.1)
- No cartão da série sai a frase "última vez …" (telas/52). À esquerda da carga e à esquerda das repetições (ou do tempo) fica um espaço fixo, estreito, com a diferença para a última vez em duas linhas pequenas: a seta e o número em cima, a unidade embaixo ("▲ 1" / "kg", "▼ 2,5" / "kg", "▲ 1" / "rep"; por tempo, "▲" / "0:05"). Subiu é verde, desceu é vermelho, nas cores de hoje. O espaço existe sempre, para o número não pular quando a seta aparece ou some. Não aparece seta quando o valor é igual ao da última vez, quando a série nunca foi feita, nem no primeiro treino do exercício num local novo (hoje ali a frase mostra a referência de outro local, sem setas; o número que vem preenchido continua vindo de lá). A comparação segue as regras de hoje (no tipo de carga do cartão; repetições com repetições, tempo com tempo). (decidido pelo usuário em 03/12/2026: "no lado esquerdo do peso e das reps você coloca a seta com o valor e remove essa frase última vez"; e, ao ver o mockup 52, "Sim, como no mockup" e, para o local novo, "Nada"; entra na 1.3.1) (substituída: ver a linha seguinte, telas/58)
- No cartão da série (telas/58 a telas/61; o caminho passou pelos mockups 52 a 57), cada linha de valor (a carga; as repetições ou o tempo) fica assim: à direita, um bloco só com os dois botões empilhados, cinza, dividido por uma linha fina, com "+" em cima (aumenta) e "−" embaixo (diminui), grandes e amarelos, sem o número do passo (telas/59; as setas do 58 foram trocadas por "+" e "−" ao comparar); à esquerda do bloco, o número encostado na unidade ("kg", "reps ⌄", "min ⌄"); logo à esquerda do número, com uma margem, a diferença para a última vez numa linha só ("▲ 1 kg", "▼ 2,5 kg", "▲ 1 rep", "▲ 0:05"; verde subiu, vermelho desceu). Sai a frase "última vez …" e saem os botões "−2,5" / "+2,5" dos dois lados. O seletor "peso total ⌄" fica embaixo da carga, centralizado sob o número, mas nunca passa da ponta direita do "kg": com número estreito ele encosta à direita no "kg", com número largo fica centralizado. Na linha da carga, o número e o "peso total ⌄" formam um conjunto, e o bloco de "+" e "−" fica centralizado na altura desse conjunto inteiro (telas/60). Cada metade do bloco tem 56 × 48, a medida mínima de toque do Android (bloco de 56 × 97 com a linha do meio; telas/61). Sem diferença (igual, nunca feita, primeiro treino num local novo), nada à esquerda do número. A comparação segue as regras de hoje. (aprovado pelo usuário em 03/12/2026 ao ver o mockup 58: "está bom dessa forma, mas quero analisar outras coisas antes de construir"; liberado para construir em 03/12/2026: "pode implementar essas mudanças")
- Na tela das séries previstas de um exercício da ficha, o título da coluna da carga é o seletor do tipo de carga: "Peso total ⌄" ou "Cada lado ⌄". Tocar abre a mesma folha "Tipo de carga" do treino, e escolher troca o tipo do exercício na hora (em todas as fichas); os números previstos não mudam. Tela 46. (decidido pelo usuário em 02/12/2026; entra na 1.3.0)
- Saem dessa tela os botões "Trocar exercício" (sai de vez) e "Tirar da ficha". Tirar um exercício passa para a lista de exercícios da ficha: deslizar o item para a esquerda mostra "Tirar" em vermelho, e tocar tira; segurar não faz nada novo (a alça ⋮⋮ continua arrastando). Tela 45. (decidido pelo usuário em 02/12/2026; entra na 1.3.0)
- Na lista de exercícios da ficha, a linha aberta pelo deslize se fecha ao tocar em outra linha, em "Adicionar exercício", ao começar a arrastar uma alça ou ao sair da tela; não há uma área que cubra a tela para fechar. (decidido ao construir, a mostrar ao usuário)
- O "Tirar" fica com letra e ícone escuros sobre o vermelho do app, porque o branco tem pouco contraste (2,3 para 1, contra 9 para 1 do escuro); o desenho 45 tinha branco sobre um vermelho mais fundo. (decidido ao construir, a mostrar ao usuário)
- Para o leitor de tela, o exercício da lista tem a ação "Tirar da ficha", que tira direto, sem o deslize; "Tirar" fica escondido do leitor enquanto a linha está fechada. (decidido ao construir, a mostrar ao usuário)
- Trocar o tipo de carga no título da coluna grava o tipo no exercício na hora; os números previstos ficam como estão, a ficha não é marcada como alterada e não nasce uma versão nova dela. (decidido ao construir, a mostrar ao usuário)
- No cartão da série, "Aquecimento" e "Trabalho" têm 34 de altura (eram 44); o toque continua alcançando 44. Só nesse cartão: o mesmo controle nas outras telas fica como está. Tela 42, opção C. (decidido pelo usuário em 02/12/2026)
- O nome do exercício na tela de registrar série tem letra 30 (era 34, o tamanho dos títulos das outras telas, que continuam em 34). Tela 43, opção B; ele viu a opção C (26) no emulador e preferiu a B. (decidido pelo usuário em 02/12/2026)
- Para o cartão da série caber sem rolar (com 3 séries e a tabela, a linha das repetições abria escondida atrás do botão do pé), o caminho passou pelas telas 63 a 71, e a tela de registrar série fica como a telas/71 (e a telas/69 quadros 3 e 4): **o alto da tela**: o cabeçalho fica "‹ Resumo do treino" e a pausa; saem as setas e o texto "Exercício 4 de 5" (a linha de cima do nome deixa de existir); o menu do exercício (três pontos) fica na linha do nome, à direita; embaixo do nome, numa linha, a etiqueta do grupo muscular e, depois dela, "3 séries: 3 trab." (se não couber, quebra a linha); os halteres e a tabela ficam como hoje. **Trocar de exercício** passa para o menu do exercício, que ganha no fim, depois de "Pular exercício", "Exercício anterior" e "Próximo exercício" em amarelo (o texto e o ícone na cor de destaque, o fundo do ícone amarelo escuro), para se destacarem das outras opções (telas/73 quadro 2; "pode deixar eles também no final", "73 2 aprovado"), cada um com o nome do exercício embaixo e só quando há exercício daquele lado (andando só pelos exercícios não pulados, como as setas); "Próximo exercício" pergunta antes de sair de um exercício não feito, como a seta fazia; "Exercício anterior" nunca pergunta; vale também no treino encerrado aberto para corrigir. **O cartão** perde os botões + e −: embaixo de "1ª série" e "Aquecimento / Trabalho", a carga e as repetições (ou o tempo) ficam lado a lado, cada uma na sua metade, centrada: a diferença para a última vez em cima ("▼ 2,5 kg", "▲ 1 rep", "▲ 0:05"), o número com a unidade no meio ("kg"; "reps ⌄" / "min ⌄", que continuam abrindo a escolha da medida), e, só na carga, "peso total ⌄" / "cada lado ⌄" embaixo e, com "cada lado", a soma ("205 kg no total") numa linha abaixo dele. Tocar no número abre a edição (linha abaixo). O resto do cartão (o cronômetro da série por tempo, a correção, "Remover série") fica como hoje. Com o teclado aberto não há mais a tela de hoje com o cartão em cima: a edição ocupa a tela. (decidido pelo usuário em 03/12/2026: "a tag do tipo de exercício coloque antes do número de séries", "pode realmente tirar as setas", 65 quadro 2, 69 "como na 71 / 69", 71 "ficou ótimo podemos deixar assim", "pode construir"; andar só pelos não pulados, o treino encerrado e a soma numa linha própria: proposta)
- A edição de um valor do cartão da série é uma tela própria (telas/67 quadros 4 e 5, ajustada na telas/68 e na telas/70): só o número no meio, grande, com a unidade ("kg", "reps", "min"); à esquerda um botão que diminui e à direita um que aumenta, cada um dizendo quanto mexe ("−2,5" / "+2,5" na carga, com o passo do exercício; "−1" / "+1" nas repetições; "−5 s" / "+5 s" no tempo, telas/70 quadro 2); embaixo, o teclado de números aberto. Não aparecem "Resumo do treino", a pausa, a diferença nem o tipo de carga; no alto, só uma seta "‹". OK guarda e volta ao cartão; a seta "‹" (e o voltar do Android) volta sem guardar o que foi digitado. (decidido pelo usuário em 03/12/2026: a ideia é dele, "o quadro 67 está aprovado", "isso a tela 70 está ótima"; voltar sem guardar: proposta)
- O ícone de pausa é preenchido, com as barras mais finas que as do contorno largo: cada barra com 6 de largura e 4 entre elas, num ícone de 18 de altura (telas/66 quadro 2). Vale para o botão de pausar e para o aviso de treino pausado. (decidido pelo usuário em 03/12/2026: "troque o ícone de pause por um com fill", "deixe as colunas um pouco mais finas", "número 2")
- O cartão da série evolui para dois **blocos táteis simétricos** lado a lado (telas/74, opção B): o cartão ganha borda sutil (`line1`) e o seletor `Aquecimento / Trabalho` fica sobre um trilho rebaixado visível (`surface0` + borda `line1`), com a opção ativa em `surface2` e texto na cor da série (amarelo no trabalho, azul no aquecimento), sem competir com o botão cheio do pé. Cada valor (carga; repetições ou tempo) mora num bloco próprio rebaixado (`surface0` + `line1`, `radius.lg`), sem sublinhado pontilhado e com feedback `pressed` no toque: no topo do bloco, um micro-cabeçalho com o rótulo (`CARGA` / `REPS` / `TEMPO`) à esquerda e a unidade (`kg` / `reps` / `min`) ou a diferença para a última vez (`▲ 2,5 kg`, `▼ 1 rep`, `▲ 0:05`) à direita (mantendo `kg` ou `min` ao lado do número quando a diferença ocupa o canto); no centro, o número grande (46 pt); embaixo, a linha de apoio (`42,6 kg no total` na cor da série quando "cada lado" > 0, ou `quilos` / `repetições` / `minutos` para manter os dois blocos nivelados); e, no rodapé separado por uma linha fina (`line1`), o seletor secundário de largura inteira (`cada lado ⌄` / `peso total ⌄` na carga; `reps ⌄` / `tempo ⌄` na medida, com altura tocável de 44 dp via `hitSlop`), isolando os controles raros da área de edição dos números. (decidido pelo usuário em 03/12/2026: "ficou bom de mais a versao B implemente e atualize as documentacoes com essa mudanca")
- O aplicativo ganha **seleção de tema** em **Configurações → Aparência → Tema**, com troca imediata em todo o app (salva na tabela `settings`, sem migração de banco) e duas paletas (telas/75): **Oceano** (padrão — azul-marinho profundo `#07131A` / cartões `#10232E` / blocos `#0A1922`, trabalho em azul-oceano `#38BDF8` e botões cheios `#0284C7` com texto branco `#FFFFFF`, aquecimento em turquesa-água `#5EEAD4` e botões cheios `#0F766E` com texto branco) e **Clássico** (a paleta original preto `#000000` com amarelo `#F2B824` e azul `#5B9BF0` preservada como opção). Os layouts das telas não mudam. (decidido pelo usuário em 03/12/2026: "as cores estão muito parecidas com uma rede de academias Smartfit", "o azul do oceano está ótimo", turquesa-água G5, "vamos criar temas, deixe o outro tema como está lá e vamos criar esse e deixar esse como o default")

### Redesenho visual do fluxo de treino (telas 76 a 81 — decidido tela a tela antes de implementar)

- **Tela 1 · Hoje** (telas/76): o cartão principal (ficha programada para hoje e treino em andamento) adota o formato **B2** (`surface1` + borda `line1`), com cabeçalho com ícone de calendário + `PROGRAMADA PARA HOJE` (ou selo `EM ANDAMENTO` + local), dois blocos táteis `surface0` lado a lado com tiles de ícone coloridos (`Exercícios` em azul e `Estimativa` em turquesa — rótulo em cima, número embaixo para nunca quebrar texto em 360 dp; no treino em andamento, `Séries feitas` e `Decorrido`), botão primário cheio (`Começar treino` / `Continuar treino`) e `✕ Não fui hoje` ancorado num rodapé `surface0` separado por linha fina. A lista **Outras fichas** adota o formato **v3 opção 3**: cada ficha é um cartão tocável inteiro (`surface1` + `line1`) com o ícone da ficha num bloco `surface0` + `line1` à esquerda, nome e metadados ao centro e seta `›` à direita. (decidido pelo usuário em 03/12/2026: "gostei da B2", "so mais uma coisa atuamnete tinhamos um icone representando a ficha na lista de fichas quero ver mock com ele tambem", "gostei da v3 opcao 3")
- **Tela 2 · Conferir o treino** (telas/77): adota o formato **A1** — painel da ficha (`surface1` + `line1`) com botão `Trocar`, seletor de variação rebaixado, seletor de `Local` de largura inteira com tile de alfinete turquesa, e faixa dividida `surface0` deixando `N exercícios` e `~X min` claramente separados. Cada exercício aparece em cartão tátil com alça de arrastar, nome, tag de grupo, os **halteres reais (`MiniPlates`)**, contagem de séries e botões diretos `⇄` (trocar) e `✕` (remover). (decidido pelo usuário em 03/12/2026: "a v2 voce nao colocou os alteres nos exercicios eles sao importantes pra mim ee u gostei de algo na linah da opcao 1 mas nao gosteo de juntar o exercicio com o tempo pois nao ficou claro que sao 5 exercicios", "GOstei da A1")
- **Tela 3 · Registrar série** (telas/78): preserva o `SetCard` de blocos táteis (telas/74) e adota **2B+ + D2+**. Durante a série (**2B+**): topo com pílulas táteis `‹ Resumo` e `|| Pausar` (`surface1` + `line1`), botão `•••` com caixa tátil (`surface1` + `line1`, preservando o ponto indicador de ajustes do aparelho) ao lado do nome do exercício, e a barra de halteres (`PlateBar`) sem linhas de planilha, com cada série num mini-cartão arredondado (`surface0`, e `surface1` + borda na cor da série para a série da vez). Os halteres da `PlateBar` (tanto na tela do exercício quanto dentro de `Cargas ⌄` expandido) adotam o mesmo desenho de **2 anilhas de cada lado** do `MiniPlates` da tela 77. Ao concluir todas as séries do exercício (**D2+**): cartão centralizado (`surface1` + `line1`) com selo circular verde de concluído, pílulas coloridas nas cores das séries (`aquec.` em turquesa e `trabalho` em azul) e botão largo `+ Mais uma série` em `surface0`. (decidido pelo usuário em 03/12/2026 e 04/12/2026: "gosto da 2 ms esses botoes uma boixo dooutro esta estranho", "a parte 2 no D2 use as tags das cores nas series eu gostei disso", "D2+ esta aprovado", "mas acho que prefiro os ... com caixa fica estranho sem", "na tela 3 v4 podemos is de 2b+", "eu goste desse alter com 2 anilhas que voce fez na tela de resumo do treini voce consegue mudar os alteres de dentro da carga tambem para esses e na tela do exercicio tambem?")
- **Troca de tipo da série (`Aquecimento` / `Trabalho`) no registro** (substitui a proposta das linhas 231–235 de `2026-11-30-fit-track-design.md`): trocar entre `Aquecimento` e `Trabalho` no cartão da série muda **o tipo da própria série selecionada no lugar** (tanto em série pendente quanto em série extra ou já concluída), atualizando imediatamente o haltere e os ordinais na barra sem pular para outra série nem deixar uma série pendente do outro tipo para trás. Para acrescentar uma série extra além das planejadas, usa-se o `+ série` no fim da barra. (decidido pelo usuário em 04/12/2026: "quando eu troco do aqurciment pra trabalho voce esta avancando para outra serie e nao mudando s serie atual para esse novo tipo", "sim")
- **Tela 4 · Editar valor** (telas/79): adota o formato **3+** — cabeçalho com botão voltar tátil e contexto do campo, série e exercício (`Carga · 2ª série` / nome do exercício); visor de largura total em `surface0` + `line1` com rótulo do tipo de carga à esquerda e diferença limpa à direita (`+5 kg`, sem a data após os quilos); barra simétrica de botões de passo (`− 2,5 kg` / `+ 2,5 kg`, ou passo de reps/tempo) logo acima do teclado numérico, que ganha teclas táteis arredondadas (`surface1` + `line1`) e divisória superior. (decidido pelo usuário em 03/12/2026: "no flow 4 gosto da 3 mas nao aparece a data depois dos kg", "na tela 4 v2 3+ aprovada")
- **Tela 5 · Resumo do treino em andamento** (telas/80, refinado em telas/82): adota **1C + D2 com halteres e contagem da 77**. O painel superior (**1C**) traz cabeçalho com `✎` e pílula `|| Pausar`, painel da ficha com seletor de `Local` largo e 3 blocos táteis separados (`Início`, `Tempo`, `Descanso`) com ícones coloridos ao lado dos valores. Os cartões de exercício abrem recolhidos exibindo os **mesmos halteres da tela 77** (`19 × 12`, preenchidos quando feitos, vazados quando pendentes, com halo na série atual, turquesa para aquecimento e azul para trabalho) acompanhados da **contagem de séries** (`1 aquec. · 3 trab.`) e da pílula `Cargas ⌄`; tocar em `Cargas ⌄` expande o cartão no lugar mostrando os halteres deitados com a tabela de carga e repetições (e o botão vira `Ocultar ⌃`), enquanto tocar no cartão abre o exercício. (decidido pelo usuário em 03/12/2026: "gistei a principio da A1 mas talvez usar um pouco de icones para inicio tempo descanso", "gostei masi da 1C", "faca um test com eles deitados mesmo pequenos sem carga tambem", "gostei do D2", "no fluxo 77 eu gostei bastante da forma e do tamanho dos alyeeres la e da contagem das series, vamos implementar eles no fluxo 80 e no fluxo 81")
  - **Modo de edição do resumo (`✎` ligado)**: o botão de pausar some do topo; ao lado do lápis aparece o botão `✓ Salvar` (salvando o rascunho de alterações), e o rodapé fixo da tela passa a exibir o botão `+ Adicionar exercício`. (decidido pelo usuário em 04/12/2026: "no resumo da ficha quando clicar no lapis de edicao o botao de pause al em cima deve sumir, al lado do lapis deve ter um botao salvar alteracoes e o botao de salvar e no botom deeve ter um nbotao de adicionar exercicio")
- **Tela 6 · Treino encerrado** (telas/81, refinado em telas/82 e telas/83): adota **Opção 1 + D2 com halteres e contagem da 77 + menu `•••` no topo (telas/83 opção 1)** — espelha a Tela 5 com painel 1C contendo selo `✓ Feito` ao lado de `B1` no cabeçalho do cartão (ou estado de não concluído), seletor de `Local`, 3 blocos táteis (`Dia`, `Horário` com indicador de edição, `Duração`) e faixa `Ver análise deste treino ›` integrada no rodapé do painel (testado espaçamento alternativo em telas/84 e mantido o desenho da 83). O botão vermelho `Excluir treino` sai do rodapé da tela e passa para a folha aberta pelo botão tátil `•••` no canto superior direito (junto com `Ajustar horário` e `Trocar local`), deixando o rodapé limpo e evitando toques acidentais. A lista de exercícios feitos usa os mesmos cartões recolhíveis com halteres da 77 + contagem de séries + `Cargas ⌄` / `Ocultar ⌃` (toque no cartão abre para corrigir) e `NotDoneCard` polido em `surface0` + `line1`. (decidido pelo usuário em 03/12/2026: "a principio esta bom", "no fluxo 77 eu gostei bastante da forma e do tamanho dos alyeeres la e da contagem das series, vamos implementar eles no fluxo 80 e no fluxo 81", "a tela 82 esta aprovada", "no fluxo 81 tambem vamos mudar algo no quero esse excluir teino aparecemdo ali daquela forma", "tela 83 opcao 1 aprovada", "manter o quadro 83")

### Redesenho visual do fluxo de cadastrar ficha (telas 85 a 92 — decidido tela a tela antes de implementar)

- **Padrão global dos chips de filtro (`ChipStrip` / `Chip`)** (telas/89): chips de filtro por grupo muscular (e filtros semelhantes no app) passam a usar o estilo pílula tingida — inativos em `surface0` com borda `line1` e texto `textSecondary`; selecionado em `accentTile` com borda `accent` e texto `accent` semi-bold (em vez de botão azul sólido), sem competir com os botões primários. (decidido pelo usuário em 03/12/2026: "ta tela 89 voce mudou um pouco o estilo dos filtros pre cadastrados la em cima todos, costa, .... e eu gostei bastante da focmo como ficou deixe registrado que eh assim que eu quero")
- **Tela 1 · Lista de fichas** (telas/85, refinado em telas/86): adota **Opção 1+** (`surface1` + `line1`) — bloco de ícone da ficha (`surface0` + `line1`, igual à lista *Outras fichas* da Tela 1) ao lado do nome largo (sem seta `›`), chips azuis (`accentTile`) apenas quando a ficha tem mais de uma variação (quando é ficha única, não exibe nenhum rótulo extra), tags de grupos musculares, e rodapé `surface0` separado por linha fina dedicado somente à recorrência com ícone colorido (`calendar` turquesa / `repeat` azul, sem texto "Editar"). O acesso a `Fichas arquivadas` vira uma linha tátil `surface0` + `line1` com ícone de arquivo, contador em pílula e seta `›`. (decidido pelo usuário em 03/12/2026: "gostei da 1 mas se a ficha for unica nao precisa mostarr nada", "e nao precisa desse editar esquito ali", "e nao precisa da seta tambem", "a 86 esta aprivada")
- **Tela 2 · Nova / Editar ficha** (telas/87 e telas/88): adota **Opção 2 — duas abas (`Detalhes` | `Exercícios (N)`)** sob o cabeçalho (`‹`, título, `•••` quando editando ficha já salva com Histórico/Duplicar/Arquivar/Excluir, e `✓ Salvar`). A aba **Detalhes** organiza os campos em 3 cartões `surface1` + `line1` (Nome + Descanso entre séries; Recorrência com `Descanso em dias` / `Dias da semana` + `Começa em` para fichas ainda não usadas; switch `Variação de ficha`). A aba **Exercícios** mostra a barra de variações (`B1`, `B2`, `+` e nome da variação) apenas quando `Variação de ficha` está ligada (oculta quando desligada), a lista de exercícios em cartões táteis com alça de arrastar, os **halteres `19 × 12` e contagem de séries da tela 77**, seta `›` para editar séries previstas, **mantendo o swipe para a esquerda (`Tirar`)** para remover o exercício, e o botão `+ Adicionar exercício`. (decidido pelo usuário em 03/12/2026: "na 87 me mostre descanso em dias e me mostre como que fica sem uma variacao cadastrada", "gostei da 2", "manter o swipe")
- **Tela 3 · Escolher exercícios** (telas/89): adota **Opção 1** — cabeçalho tátil com contador `N selec.` quando há itens marcados, campo de busca em `surface0` + `line1`, faixa de filtros no novo padrão tingido, e cada exercício em cartão tátil `surface1` + `line1` (itens selecionados destacam com fundo `accentTile`, borda `accent` e check preenchido; itens já presentes na ficha aparecem atenuados em `surface0` com a pílula `Na ficha`), acima do rodapé fixo `+ Adicionar N exercícios`. (decidido pelo usuário em 03/12/2026: "e na tela 89 eu quero a opcao 1")
- **Tela 4 · Séries previstas** (telas/90, refinado em telas/91 e telas/92): adota **`92 · 2C`** — `✓ Pronto` vai para o canto superior direito (alinhado ao `✓ Salvar` da Tela 2), e todas as séries moram num **painel único `surface1` + `line1`** com cabeçalho fixo (`SÉRIE` | `Peso total ⌄` / `Cada lado ⌄` | `REPS` / `TEMPO`), lista interna rolável de linhas com pílulas suaves (`Aquec. N` em turquesa, `Trab. N` em azul) + campos rebaixados `surface0` + `✕`, e os botões **`+ Aquecimento` e `+ Trabalho` sempre fixos no rodapé do painel** (nunca escondidos pela rolagem). (decidido pelo usuário em 03/12/2026: "na tela 90 eu queria ver como melhoramos esses botoes + aquevimento e trabalho pois dependendo ele sficam escondidos", "e da opcao 2", "e gostei da forma do C", "vamos de 2C")

### Redesenho visual do fluxo de exercícios (telas 93 e 94 — decidido antes de implementar)

- **Tela 1 · Lista de exercícios** (telas/93): adota **Opção 1** (alinhada ao padrão da tela 89) — cabeçalho `Exercícios` + `+ Novo`, busca em `surface0` + `line1`, filtros por grupo muscular no padrão global tingido (`89`), cada exercício em cartão tátil `surface1` + `line1` sem seta repetida (nome à esquerda, tag de grupo à direita, e `📅 Última vez em DD/MM` quando já feito), e linha `Exercícios arquivados` no mesmo estilo `surface0` + `line1` com ícone de arquivo e contador da tela 86. (decidido pelo usuário em 03/12/2026: "vamos de 1 o que ja foi definido antes vamos fazer igual")
- **Tela 2 · Novo / Editar exercício** (telas/94): adota **Opção 2** — cabeçalho tátil com `‹`, `•••` (`Arquivar`, ao editar) e `✓ Salvar`; **Cartão 1 (Identificação)** reunindo `Nome do exercício` + `Grupo muscular` com os chips tingidos da `89` e `+ Outro` tracejado; **Cartão 2 (Registro)** reunindo `Como se mede` (`Repetições` | `Tempo`) e `Tipo de carga` (`Peso total` | `Cada lado`) em controles `Segmented` rebaixados (`surface0`/`surface2`, sem brigar com o `✓ Salvar`); e, ao editar, caixa `UsedInNote` em `surface0` + `line1` com ícone informativo (e a nota de arquivar abaixo). (decidido pelo usuário em 03/12/2026: "prefiro a 2")

### Redesenho visual de Configurações (tela 95 — decidido antes de implementar)

- **Configurações** (telas/95): adota **Opção 1** — agrupa as opções em 3 cartões `surface1` + `line1` com divisórias finas internas e tiles de ícones coloridos: **Treino** (`Tempo por série`, `Descanso padrão`, `Passo da carga`), **Aparência** (`Tema` com prévia das duas cores e abrindo a folha de seleção como hoje) e **Sobre** (`Versão do app` e `Registro de erros` com ação `Copiar`), seguidos do aviso de dados locais em `surface0` + `line1`. (decidido pelo usuário em 03/12/2026: "95 opcao 1")

### Redesenho visual do fluxo de Análises (telas 96 a 100 — decidido antes de implementar)

- **Tela 1 · Aba Treinos** (telas/96): adota **Opção 2** — seletor de abas (`Treinos | Exercícios | Semana | Simulador`) em `Segmented` rebaixado (`surface0`/`surface2`), chips de filtro (`Todos | Concluídos | Não concluídos`) no padrão global da `89`, e treinos agrupados por mês dentro de um cartão único `surface1` + `line1` com divisórias finas (`line1`) e selo de data em `surface0` (`03 QUI`). (decidido pelo usuário em 03/12/2026: "96 quero  2")
- **Tela 2 · Análise do treino** (telas/97): adota **Opção 1** — cartão resumo espelhando a Tela 6 (`83`) com selo `✓ Feito` ao lado do título, dois blocos rebaixados `surface0` com ícones coloridos (`Duração` e `Trabalho total` com diferença em verde) e `Ver as séries deste treino ›` no rodapé do cartão; seções `TRABALHO POR EXERCÍCIO` (azul) e `TRABALHO POR GRUPO MUSCULAR` (turquesa) em cartões `surface1` + `line1` com barras arredondadas sobre trilho `surface0` (adotando também divisórias finas respiradas para coerência com a `100`). (decidido pelo usuário em 03/12/2026: "97 1")
- **Tela 3 · Aba Exercícios e Evolução do exercício** (telas/98): aba `Exercícios` alinhada à Tela `93` (busca `surface0`, chips da `89`, cartões limpos sem seta mostrando última sessão e quantidade); tela `Evolução` com `Segmented` rebaixado (`Gráficos | Números` e período `1M | 3M | 6M | Tudo`), chips de local no padrão da `89`, gráficos `MAIOR CARGA` e `TRABALHO TOTAL` dentro de cartões `surface1` + `line1`, lista de treinos abaixo em cartões com chip de posição, e visão `Números` em tabela unificada `surface1` destacando diferenças e trocas de posição. (decidido pelo usuário em 03/12/2026: "aprovado")
- **Tela 4 · Aba Semana** (telas/99, refinado em telas/100): seletor de semana em cartão tátil `surface1` + `line1` com setas em `surface0`, dois blocos com ícones coloridos (`Trabalho` em azul e `Treinos` em turquesa) e seção `POR GRUPO MUSCULAR` em cartão único `surface1` com **Opção 2 da `100`** (barras arredondadas em trilho `surface0`, `12 dp` acima e abaixo de cada item com divisória sutil `line1`). (decidido pelo usuário em 03/12/2026: "na semana so de um pouco mais de espaco entre os item de por grupo muscular pois estao muito proximos", "na 100 opcao 2")
- **Tela 5 · Aba Simulador** (telas/99): botão `Usar a última sessão de um exercício` em cartão tátil com ícone, combinações diferenciadas por badge/barra colorida (A azul, B turquesa, demais cores para C–F), barras sobre trilho `surface0`, campos `Séries`/`Reps`/`Carga` em blocos `surface0`, veredicto com ícone de raio e botão `+ Adicionar combinação` tracejado. (decidido pelo usuário em 03/12/2026: "o simu;ador esta aprovado")

### Redesenho visual do fluxo de Calendário (telas 101 a 104 — decidido antes de implementar)

- **Topo comum (`Dia | Semana | Mês` + seletor de período)** (telas/101, 102): adota o `Segmented` rebaixado (`surface0`/`surface2`) e a faixa de período em cartão tátil `surface1` + `line1` com setas `‹` e `›` em `surface0` (igual à aba Semana de Análises). (decidido pelo usuário em 03/12/2026: "a parte superior dos calendarios precisamos mudar pra adaptar ao que voce propos")
- **Visão Mês** (telas/102, refinado em telas/104): mantém a grade escura transparente atual, destaque de hoje em `surface1` com número azul, selos originais (`feito`, `planejado`, `não concluído`, `não fui`) e legenda abaixo, aplicando a faixa de cabeçalho `SEG–DOM` em maiúsculas sobre fundo destacado `surface1` (da `101`). (decidido pelo usuário em 03/12/2026: "sinceramente estou gostando mais do estado atual do que daas mudancas propostas", "o 102 no mes podeemos usa sua nova propsta", "no 102 eu gostei do seu header do calendario qu estava na 101 aplique ele na 102 tambem", "104 validado")
- **Visão Semana** (telas/102): adota **Opção 1** — mantém o fundo escuro leve atual (hoje em `surface1`), os selos originais e o **ícone atual de bateria carregando (`BatteryCharging`)** para descanso, trocando a coluna de data da esquerda pelos quadradinhos táteis `surface0` + `line1` (`03 QUI` em destaque azul `accentTile` + `accent` para hoje). (decidido pelo usuário em 03/12/2026: "eu gostei na semana dos dias em quadradinhos", "e o icone de descanso foi definido como o icone atual nao mude ele", "e na semana opcao 1")
- **Visão Dia** (telas/103): herda os componentes aprovados nos demais fluxos — **treino feito** espelha a Tela 6 (`83`) + blocos expansíveis da `82` (`✓ Feito`, `Local`, `Horário`, `Ver análise deste treino ›` no rodapé e halteres `77`); **planejado (hoje)** usa o cartão `B2` da Tela 1 (`76`); **planejado (futuro)** usa cartão resumo no estilo da `76`/`77` (`Exercícios`, `Estimativa`, grupos) + cartões de exercício com halteres `77`; **falta (`não fui`)** em cartão tátil com selo vermelho, `Desfazer falta` e `+ Lançar treino neste dia`; **descanso** em cartão calmo preservando o ícone `BatteryCharging` + `+ Lançar treino neste dia` em dias passados. (decidido pelo usuário em 03/12/2026: "o dia quero ver o mock delee como ele herda dos outrso fluxos tambem", "103 esta validado")

### Remover uma série

- O ⋮ sai do cartão da série. (decidido)
- Segurar o halter de uma série faz aparecer um X vermelho cheio no canto dele; tocar no X remove a série; tocar em qualquer outro lugar cancela. Enquanto o X está à mostra, os outros halteres esmaecem e uma linha explica o gesto. (decidido: X vermelho cheio, opção 1 de sete)
- Enquanto o X está à mostra, as tabelas sob os halteres dão lugar à linha que explica o gesto ("Toque no X para remover a série · toque fora para cancelar"). (decidido pelo usuário em 02/12/2026)
- O botão voltar do celular também cancela o gesto. (proposta, do plano)
- Para o leitor de tela, o halter tem a ação "Remover série", que remove direto, sem passar pelo X. (decidido pelo usuário em 02/12/2026)
- Vale para qualquer série, feita ou por fazer, e remover tira a série do treino. Não existe mais "Desfazer série". (decidido: "Some do treino") Quem concluiu uma série por engano remove e toca em "+ série".
- Remover uma série de um treino encerrado não muda a situação nem os horários dele. (decidido pelo usuário em 02/12/2026)
- Ao tocar numa série já feita, o cartão de correção mostra, embaixo das repetições, "Remover série" com o X, em vermelho, que faz o mesmo. (decidido)
- A última série de um exercício não pode ser removida, como hoje: o X não aparece nela e o "Remover série" do cartão fica apagado. (proposta: é a regra que já existe)
- O texto "pulado, toque para desfazer" do resumo do treino não muda: é sobre o exercício pulado, não sobre a série. (proposta)

### O menu do exercício

- No alto da tela ficam só "Resumo do treino" e o pausar. O lápis sai. (decidido)
- Na linha "3 séries: 3 trab." fica um único botão, de três pontos deitados, que abre o menu do exercício. (decidido: ícone A de cinco) Ele substitui também o botão do relógio que mostrava e escondia a comparação.
- O menu tem, nesta ordem: "Ajustes do aparelho", "Comparar com a última vez" (uma chave), "Trocar exercício" e "Pular exercício". (decidido) Pode ganhar itens depois.
- Nesta parte o menu tem três itens, "Comparar com a última vez", "Trocar exercício" e "Pular exercício"; "Ajustes do aparelho" e o ponto amarelo do botão chegam com os locais (parte 4). (proposta, do plano) (substituída pela linha seguinte)
- "Comparar com a última vez" mantém a regra de hoje: abre desligada em cada exercício e nada é gravado. (proposta) O item some do menu quando não há treino anterior com que comparar, como o botão some hoje. (proposta)
- A chave "Comparar com a última vez" muda com a folha do menu aberta; a folha só fecha em "Fechar" ou ao tocar no fundo. (decidido pelo usuário em 02/12/2026)
- O botão ganha um ponto amarelo quando o aparelho tem ajustes anotados para o local do treino. (proposta, vista por ele no desenho aprovado) (substituída pela seção 6)
- Num treino encerrado aberto para correção, o menu não tem "Trocar exercício" nem "Pular exercício", como o lápis não aparece hoje. (proposta) (substituída pela linha seguinte)
- O botão do menu não aparece quando o menu não tem nenhum item: um treino encerrado sem vez anterior com que comparar. (proposta, do plano) (substituída pela linha seguinte)
- Com "Ajustes do aparelho" sempre no menu (parte 4), o botão do menu aparece sempre, também num treino encerrado sem vez anterior; o ponto amarelo segue a seção 6. (proposta, do plano)

### O cartão

- As duas linhas de valor ficam alinhadas entre si e com os botões: os números terminam na mesma coluna, "kg" e "reps" começam na mesma coluna, e número e unidade ficam centrados na altura dos botões de menos e de mais. (decidido: ele apontou o desalinhamento no desenho)
- O cartão nunca encosta no botão do pé da tela: sobra sempre um respiro de pelo menos 16. Se o conteúdo não couber, ele rola por baixo do botão. (decidido: "achei o card muito próximo do botão")

## 3. Tipo de carga: peso total ou cada lado

Tela de referência: 38.

- O cadastro do exercício ganha o campo "Tipo de carga", logo abaixo de "Como se mede", com "Peso total" e "Cada lado". Todo exercício começa em "Peso total", que é o comportamento de hoje. (decidido; o nome é dele, que não gostou de "Carga anotada")
- O campo aparece em todo exercício, também nos medidos por tempo, que podem ter carga. (proposta)
- No treino, com "Cada lado", o usuário digita o peso de um lado. Embaixo da carga há uma frase com um seletor: "cada lado" e, em amarelo, a soma, "40 kg no total", que muda junto com o número. Com "Peso total", a frase tem só o seletor, dizendo "peso total". (decidido: opção C, com o total em amarelo)
- O seletor fica nessa frase, nunca no "kg", que pareceria troca de unidade de peso. Tocar nele abre a folha "Tipo de carga", com as duas escolhas e uma linha explicando cada uma. (decidido)
- Trocar o tipo no treino vale para o exercício dali em diante e atualiza o cadastro; as séries já feitas ficam como foram anotadas. (decidido ao aprovar o desenho)
- Ao trocar o tipo numa série por fazer, o número no campo é convertido para continuar sendo o mesmo peso: 20 de cada lado vira 40 no total, e o contrário. (proposta, como no desenho aprovado) (substituída: ver a linha de 03/12/2026 logo abaixo da tela 50)
- No cartão de correção de uma série já feita, a frase com o seletor também aparece, e trocar ali muda só aquela série: é assim que ele acerta à mão os treinos antigos. Nesse caso o número não é convertido (ele está dizendo como aquele número foi anotado) e o cadastro do exercício não muda. (proposta)
- A frase "última vez", o número que já vem preenchido e as setas acompanham o tipo escolhido: com "Cada lado" tudo aparece por lado, com "Peso total" tudo aparece como soma. Uma série anotada do outro jeito é convertida para comparar igual com igual: a soma dividida por dois, ou o lado vezes dois. (decidido: "a frase última vez também tem que acompanhar")
- Onde aparece carga (a tabela sob os halteres, o CSV), aparece o número anotado, o de um lado. Onde aparece trabalho (resumo e análise do treino, evolução, volume da semana, simulador), conta o dobro: 20 kg de cada lado × 12 repetições = 480 kg. (proposta, vista por ele)
- Na evolução de um exercício, a linha da maior carga, os números e as setas usam o tipo atual do exercício, convertendo as séries anotadas do outro jeito, pela mesma regra da "última vez": nunca se compara lado com soma. Na lista de séries de cada treino o número também aparece convertido para o tipo atual, sem nenhuma marca. (proposta; a lista, decidido pelo usuário em 02/12/2026)
- Vale daqui para a frente: os treinos já registrados ficam como estão, contados como peso total. Ele disse que mistura os dois jeitos no histórico e que acerta à mão os treinos que tem. (decidido: "Só daqui para a frente")
- Cada série guarda como a carga foi anotada. Mudar o tipo depois, no cadastro ou no treino, não mexe nas séries já feitas. (proposta)
- As séries previstas da ficha seguem o tipo do exercício: a carga prevista de um exercício "cada lado" é a de um lado. (proposta)
- No CSV entra uma coluna que diz como a carga da série foi anotada (`total` ou `cada_lado`); a coluna da carga continua com o número anotado. (proposta)
- O simulador, ao usar a última sessão de um exercício "cada lado", mostra a carga por lado e calcula o trabalho em dobro. (proposta)
- Na tabela sob os halteres, uma série anotada por lado continua com a linha "carga" (não "lado"), com o número anotado, o de um lado. (decidido pelo usuário em 02/12/2026)
- Com a comparação com a última vez ligada, as duas colunas da tabela aparecem no tipo atual do exercício, convertidas só na tela, para nunca pôr lado ao lado de soma. (decidido pelo usuário em 02/12/2026) (substituída: ver a linha de 03/12/2026 sobre a tabela dos halteres)
- Com o teclado de números aberto, a frase com o seletor continua à vista, mas só troca o tipo depois que o teclado fecha. (decidido pelo usuário em 02/12/2026)
- Na correção de uma série já feita, a folha "Tipo de carga" tem o mesmo texto do treino; trocar ali continua valendo só para aquela série. (decidido pelo usuário em 02/12/2026)
- No cadastro, só "Cada lado" tem uma linha de ajuda sob o campo ("Você anota o peso de um lado só; o app conta em dobro no trabalho."), como na tela 38; "Peso total" não tem linha. (decidido pelo usuário em 02/12/2026)
- Trocar o tipo de um exercício, no cadastro ou no treino, nunca converte as cargas previstas nas fichas: os números ficam como estão e passam a valer no tipo novo. (decidido pelo usuário em 02/12/2026)
- A metade de um total ímpar arredonda para cima, aos 100 g (17,5 kg no total são 8,8 kg de cada lado). Os treinos antigos, todos marcados "peso total", aparecem convertidos como os outros, pela metade num exercício "cada lado", até ele corrigir o tipo deles. (decidido pelo usuário em 02/12/2026)
- Na evolução de um exercício "cada lado", uma linha sob o nome diz "carga de cada lado; o trabalho conta os dois lados". (decidido pelo usuário em 02/12/2026) (substituída: ver a linha de 03/12/2026 sobre as Análises em carga total)
- O simulador não tem seletor de tipo: o tipo vem do exercício. (decidido pelo usuário em 02/12/2026)
- No CSV, a coluna do tipo se chama `tipo_carga` e fica logo depois de `carga_kg`. (decidido pelo usuário em 02/12/2026)
- Ao converter uma carga de "cada lado" para "peso total", o dobro para no limite de 999,9 kg: 600 kg de cada lado viram 999,9 kg no total. O trabalho, que ninguém digita, conta o dobro sem esse limite. (proposta, do plano)
- A frase com o seletor não aparece junto do cronômetro de uma série por tempo; só aparece com o tempo marcado. (proposta, do plano)
- No simulador, o campo da carga de uma combinação "cada lado" se chama "Cada lado" (nas outras, "Carga"). Mudar um número à mão não muda o tipo da combinação: ele vem do exercício. (proposta, do plano)
- Na ficha, a coluna da carga prevista de um exercício "cada lado" se chama "Cada lado" (nos outros, "Carga"). Trocar um exercício na ficha mantém os números previstos, que passam a valer no tipo do exercício novo. (proposta, do plano)
- Numa série por fazer de um treino em andamento, a carga prevista, que é uma cópia da ficha, não é convertida quando o tipo muda. Só o número do cartão da série da vez é convertido; as séries seguintes leem o número previsto no tipo novo. (proposta, do plano)
- Trocar o tipo e voltar, sem mexer no número, devolve o número que estava no cartão (17,5 kg no total vira 8,8 de cada lado e, voltando, 17,5 de novo); se o número foi mexido no meio, vale a conversão normal. (decidido pelo usuário em 02/12/2026) (substituída: ver a linha de 03/12/2026 logo abaixo da tela 50)
- Com a comparação desligada, a tabela sob os halteres mostra cada série como foi anotada, mesmo quando o tipo foi trocado no meio do exercício e séries anotadas como soma ficam ao lado de séries anotadas por lado. (decidido pelo usuário em 02/12/2026)
- Num exercício "cada lado" com carga zero, a frase mostra só "cada lado", sem a soma; a soma em amarelo aparece com qualquer carga acima de zero. (decidido pelo usuário em 02/12/2026)

## 4. Análises: o volume da semana

Tela de referência: 37, opção A.

- A aba Análises ganha uma quarta escolha no seletor, "Semana", entre "Exercícios" e "Simulador". (decidido ao escolher a opção A)
- A semana vai de segunda a domingo. Duas setas trocam de semana; a da direita some na semana atual. (proposta, vista por ele)
- No alto, o trabalho da semana, com a diferença para a semana anterior, e o número de treinos, com as séries de trabalho. (decidido)
- Embaixo, uma linha por grupo muscular, do maior trabalho para o menor: o nome, os quilos, uma barra proporcional ao maior grupo, as séries de trabalho e a seta verde ou vermelha contra a semana anterior. (decidido)
- "Volume" é o trabalho: carga × repetições das séries de trabalho feitas, o mesmo número das outras análises, com o dobro nos exercícios "cada lado". As séries entram como contagem, ao lado. (proposta que ele manteve ao escolher a opção A)
- Um grupo em que só houve séries por tempo aparece numa frase no fim, com o número de séries e o tempo total, sem barra: tempo não entra no trabalho. (proposta, vista por ele)
- O trabalho da semana soma todos os treinos, de qualquer local. (proposta)
- Entram os treinos encerrados, concluídos ou não; aquecimento não conta, pela regra "só série de trabalho conta". (proposta)
- Semana sem treino: os dois números em zero e a frase "Nenhum treino nesta semana." (proposta)
- O rótulo da semana é "30 nov a 6 dez", e "7 a 13 dez" quando a semana cabe num mês só. Embaixo dele vai "esta semana", "semana passada" ou, mais para trás, o ano da semana (a semana de 29 dez a 4 jan é de 2026, o ano da quinta-feira). (proposta, do plano)
- A seta da esquerda sempre aparece, também nas semanas antes do primeiro treino. (proposta, do plano)
- A semana escolhida, e a escolha de "Semana" no seletor, ficam lembradas enquanto a aba vive. Sem escolha, a seção mostra a semana de hoje, também depois da meia-noite de domingo. (proposta, do plano)
- "Treinos" conta os treinos encerrados com pelo menos uma série de trabalho feita na semana; um treino encerrado sem nada feito, ou só com aquecimento, não conta. (proposta, do plano)
- As séries de trabalho do alto contam também as séries por tempo (os "65" da tela somam as 62 das barras e as 3 por tempo do abdômen). Numa linha de grupo, as séries contam as por repetições e as por tempo. (proposta, do plano)
- Um grupo em que só houve peso do corpo aparece com "0 kg" e sem barra. (proposta, do plano)
- Empate de trabalho vai pela ordem do nome. Os grupos só com tempo vão do maior tempo para o menor, cada um numa frase, seguidos da frase de sempre sobre séries por tempo. (proposta, do plano)
- As diferenças para a semana anterior são tiradas entre os quilos como aparecem na tela. (proposta, do plano)
- Um grupo que não existia na semana anterior ganha a seta com o valor inteiro; um grupo que só existiu na semana anterior não ganha linha, e a queda aparece só no total. (proposta, do plano)
- Sem treino na semana anterior não há seta, nem no total nem nos grupos, e o cartão diz "nenhum treino na semana anterior". Trabalho igual ao da semana anterior diz "igual à semana anterior". (proposta, do plano)
- O grupo de uma série é o do exercício hoje, como na análise do treino, e o treino entra na semana pela sua data, o dia do começo: um treino que passa da meia-noite de domingo conta na semana em que começou. (proposta, do plano)
- Se a leitura dos treinos falha, ficam só as setas e a semana, sem números. (proposta, do plano)
- Na semana de hoje, de segunda a sábado, a comparação é com a semana anterior até o mesmo dia da semana (numa quarta, de segunda a quarta da semana anterior); no domingo e nas semanas passadas, com a semana anterior inteira. (decidido pelo usuário em 02/12/2026)
- Nesse caso o cartão diz "em 7 dias" ao lado da seta ("igual a 7 dias atrás" sem diferença, "nenhum treino 7 dias atrás" sem treino para comparar). (decidido pelo usuário em 02/12/2026, vendo quatro opções)

## 5. O local do treino

Tela de referência: 39, imagens 1 e 2, e 40.

- Um local é uma academia, com um nome. (decidido)
- O treino é associado a um local. Na "Conferir o treino" entra o campo "Local", já preenchido com o último local usado; tocar abre a lista dos locais, com "Sem local" e "Novo local", que pede só o nome. (decidido ao aprovar o desenho)
- Trocar o local na "Conferir o treino" troca na hora a lista mostrada para a ficha daquele local, se ele tiver a sua; o que já tinha sido mexido naquela tela (ordem, exercícios) volta ao começo. (proposta)
- O local aparece junto do treino onde ele é listado: Hoje, calendário, treino encerrado, histórico das análises. Pode ser trocado depois, ao corrigir o treino. (proposta)
- O local que vem marcado na "Conferir o treino" é o do treino mais recente, também quando ele foi "sem local". (decidido pelo usuário em 02/12/2026)
- Nas listas de treinos, um treino sem local não mostra nada: só aparece o nome de um local que existe. (decidido pelo usuário em 02/12/2026)
- O local de um treino se troca no treino encerrado e também no "Resumo do treino", durante o treino. (decidido pelo usuário em 02/12/2026)
- Os treinos anteriores a esta versão ficam "sem local". (proposta)
- Apagar um local não apaga os treinos feitos nele; eles ficam "sem local". Os ajustes e a ficha daquele local somem com ele, depois de uma confirmação. (proposta)
- O campo "Local" vale também ao lançar um treino de um dia passado. (proposta, do plano)
- A folha dos locais lista primeiro os que já tiveram treino, o mais recente primeiro, cada um com "último treino: 30/11"; os nunca usados vêm depois, pela ordem do nome. (proposta, do plano)
- "Novo local" diz na própria folha que o nome já existe (sem diferença de maiúsculas, acentos ou espaços) e não salva um nome em branco. (proposta, do plano)
- O local de um treino se troca num fato "Local", com o lápis, e "sem local" aparece nesse fato. (proposta, do plano)
- O local no fato "Local" cabe numa linha só. (decidido ao construir, a mostrar ao usuário)
- Se o nome do "Novo local" foi tomado nesse meio tempo, a folha continua aberta, com o nome digitado, e o aviso do nome repetido aparece embaixo do campo; qualquer outro erro também deixa a folha aberta, com o nome, e mostra o aviso de erro de sempre no alto da tela (desenho 47, opção B), sem escolher nenhum local. (decidido ao construir, a mostrar ao usuário)
- Depois que a folha do local ou a da troca de ficha fecha, os botões de baixo ignoram toques por meio segundo, como o pé da tela de registrar série, para um toque duplo no "Cancelar" não cair em "Iniciar treino" ou "Salvar". Vale também para as linhas de edição do resumo, "Adicionar exercício", o campo "Local" e a folha dos horários. (decidido ao construir, a mostrar ao usuário)

### A carga por local

- "Pesos" é a carga que ele usa em cada aparelho daquele local. O número preenchido e as setas olham o último treino feito no mesmo local. (decidido ao pedir que a evolução leve o local em conta) A frase continua sendo só "última vez", nunca "última vez aqui". (decidido pelo usuário em 02/12/2026)
- No primeiro treino num local, sem treino anterior ali, não há aviso de "primeira vez neste local". (decidido) O número de partida vem, nesta ordem: da carga prevista na ficha própria daquele local, se ele tiver uma; da última vez em qualquer lugar; e só então da carga prevista na ficha padrão. Quando vem de outro local, a linha mostra essa referência sem seta. (proposta; a segunda parte é dele: "1 sim") A linha é a de sempre, "última vez 60 kg × 10", sem o nome do outro local e sem "sem local". (decidido pelo usuário em 02/12/2026)
- Uma série sem equivalente no último treino feito neste local vem da carga prevista da ficha, não de outro local: o outro local só dá o ponto de partida do primeiro treino do exercício ali. (decidido pelo usuário em 02/12/2026)
- "Comparar com a última vez" compara só com a última vez no mesmo local; no primeiro treino num local, o item sai do menu. (decidido pelo usuário em 02/12/2026)
- Num treino "sem local", a "última vez" olha os treinos sem local. (proposta)
- A análise de um treino compara o trabalho com a vez anterior da mesma variação no mesmo local (um treino sem local, com a anterior sem local). O "Usar a última sessão" do simulador continua pegando a última sessão em qualquer local, e o volume da semana soma todos os locais. (decidido pelo usuário em 02/12/2026)
- Quando a variação já foi feita em outro local, mas nunca neste, a nota do "Trabalho total" da análise diz "primeira vez neste local" (ou "primeira vez sem local", num treino sem local); sem nenhuma vez anterior, a frase de sempre. (decidido pelo usuário em 02/12/2026)
- Um treino "sem local" também tem de onde partir: se o exercício nunca foi feito sem local, o número de partida vem de um treino feito num local, sem setas. "Sem local" conta como mais um local. (decidido ao construir, a mostrar ao usuário)

### A evolução por local

- Na evolução de um exercício, uma fileira deixa escolher o local, com "Todos" no fim. A tela abre no local do treino mais recente daquele exercício. (decidido: opção A, "escolher o local")
- Com um local escolhido, os dois gráficos, os números, as setas, os avisos de posição, a lista e o CSV mostram só os treinos daquele local. (proposta)
- "Sem local" conta como um local nessa fileira, com esse nome, quando o exercício tem treinos sem local. A fileira só aparece quando há mais de uma escolha além de "Todos", e abre na do treino mais recente. (proposta)
- A fileira tem só os locais com treino do exercício no período escolhido. (decidido pelo usuário em 02/12/2026)
- O CSV ganha a coluna `local`, logo depois de `variacao`, com o nome do local ou "sem local". (decidido pelo usuário em 02/12/2026)
- A lista de treinos da evolução põe o local depois do título de cada treino. (proposta, do plano)
- Se o local escolhido sai da fileira ao trocar o período, a escolha volta ao primeiro da fileira (o do treino mais recente do período) e a escolha antiga é esquecida. (proposta, do plano)
- Na lista "Treinos com este exercício", com um local escolhido as linhas não repetem o local (são todas dele); em "Todos", o local vai numa linha só dele, embaixo da ficha, cortado com "…" se for comprido. Tela `telas/48-local-na-lista-da-evolucao` (opção B). (decidido pelo usuário em 03/12/2026)

## 6. Os ajustes do aparelho

Telas de referência: 39, imagens 3 a 10, e 40, imagens 5 a 12.

- Um aparelho pode ter mais de um ajuste. Cada ajuste é um nome e um valor. "Altura do banco" e "Encosto" vêm por padrão; o usuário pode adicionar quantos quiser, com o nome que escrever. (decidido) O valor é livre: um número, "furo 3", "neutra". (proposta; a "Pegada: neutra" do exemplo agradou)
- Os ajustes são guardados por exercício e por local. (decidido)
- Eles não ficam sempre à mostra na tela do exercício: aparecem ao tocar em "Ajustes do aparelho", no menu. (decidido, depois de ver a caixa e o botão lado a lado já com o tipo de carga no cartão)
- A folha "Ajustes do aparelho" abre só para ver: o nome de cada ajuste de um lado, o valor do outro, em linhas simples, sem etiquetas. Embaixo, "Fechar" e "Editar". (decidido)
- "Editar" mostra os campos: o valor de cada ajuste, um X para tirá-lo, e "Adicionar ajuste". Embaixo, "Cancelar" e "Salvar" lado a lado, com um espaço maior entre "Adicionar ajuste" e os botões. Salvar volta ao modo de ver. (decidido)
- Sem nenhum ajuste para mostrar, a folha abre direto nos campos, com "Altura do banco" e "Encosto" esperando o valor (salvo num local deixado vazio de propósito, logo abaixo, em "O padrão"). O que ficar sem valor não é guardado. (proposta)
- De um ajuste já guardado só o valor se edita; para mudar o nome, tira-se o ajuste e acrescenta-se outro. (decidido pelo usuário em 02/12/2026)
- A folha sem nada para mostrar abre com "Altura do banco", "Encosto" e uma linha para escrever um nome próprio. (proposta, do plano)
- Um nome ou um valor em branco não é guardado, e dois ajustes com o mesmo nome ficam como foram escritos. (proposta, do plano)
- O nome do local aceita até 40 letras, o nome de um ajuste até 30 e o valor até 20. (proposta, do plano)
- A folha de um local deixado vazio, com "Editar", oferece os mesmos campos da folha sem nada para mostrar. (proposta, do plano)
- Salvar a folha sem nada escrito, num aparelho que não mostrava nada, não deixa o local vazio de propósito: um padrão anotado depois ainda chega a ele. (proposta, do plano)

### O padrão

- Um local novo usa o padrão como base, inclusive os ajustes, e o usuário muda o que precisar durante o treino naquele local. (decidido)
- O padrão é um só por exercício, o mesmo em todas as fichas em que o exercício aparece, porque o aparelho é o mesmo. (decidido ao aprovar o desenho)
- Os primeiros ajustes anotados para um exercício, se ainda não houver padrão, viram o padrão. Depois disso, o que se muda num treino vale só para o local daquele treino. (decidido: "1 sim")
- Os primeiros ajustes, anotados num local, viram o padrão e ficam também como os ajustes daquele local. (decidido pelo usuário em 02/12/2026)
- O padrão é mostrado e mudado em dois lugares: na ficha normal, na tela do exercício, porque "ela vai ser a referência para todas as outras", e no cadastro do exercício. (decidido)
- Um local que ainda não mudou os ajustes de um exercício mostra os do padrão, com o aviso "Do padrão". O que for salvo ali passa a ser daquele local, e o aviso some. (proposta, vista por ele)
- Tirar todos os ajustes de um aparelho num local deixa aquele local vazio para aquele aparelho, mesmo que o padrão tenha ajustes: ele não volta ao padrão. A folha abre vazia, para ver, com "Editar", sem o aviso "Do padrão", e o botão de menu fica sem o ponto amarelo. (decidido pelo usuário em 02/12/2026)
- O ponto amarelo do botão de menu aparece sempre que a folha tem algo para mostrar (os ajustes do local ou os do padrão), também num local novo; não aparece sem nenhum ajuste, nem num local deixado vazio. (decidido pelo usuário em 02/12/2026)
- Num local deixado vazio, a folha mostra "Nenhum ajuste anotado neste local." e a linha do menu diz "nenhum ajuste neste local". (decidido pelo usuário em 02/12/2026)
- Não há botão para voltar ao padrão um local deixado vazio: o usuário anota os valores de novo ali. (decidido pelo usuário em 02/12/2026)
- Salvar os ajustes num local guarda a lista inteira daquele exercício para aquele local, não só a linha mexida. Dali em diante, mudar o padrão não mexe naquele local. (proposta)
- Num treino "sem local", "Ajustes do aparelho" mostra e muda o próprio padrão, sem o aviso "Do padrão"; o ponto amarelo do botão aparece quando o exercício tem padrão. (proposta)
- Tirar todo o padrão de um exercício num treino "sem local" deixa sem nada os locais que nunca salvaram os seus. (proposta, do plano)
- O menu do exercício diz, sob "Ajustes do aparelho", quantos ajustes são e de onde vêm: "3 ajustes neste local", "2 ajustes do padrão", "nenhum ajuste anotado" ou "nenhum ajuste neste local". O alto do menu leva o nome do local. (proposta, do plano)
- O item "Ajustes do aparelho" aparece também num treino encerrado aberto para correção; por isso o botão de menu está sempre ali. (proposta, do plano)
- Quando o exercício não tem padrão (nunca teve, ou foi tirado num treino "sem local"), a primeira lista salva num local também vira o padrão, mesmo que o local já tivesse a sua própria lista; depois de tirar o padrão de propósito, o próximo salvo num local traz um padrão de volta. (decidido ao construir, a mostrar ao usuário)
- Se a lista guardada de ajustes de um aparelho estiver ilegível, salvar a sobrescreve com a nova. (decidido ao construir, a mostrar ao usuário)

## 7. Os locais fora do treino, e a ficha em cada local

Tela de referência: 40.

- A aba Fichas ganha um botão "Locais" no alto, ao lado de "Nova". Nada disto aparece na tela do exercício. (decidido: "mas não nessa tela, é claro")
- O botão amarelo da aba Fichas se chama "Nova", como na tela 40, e não mais "Nova ficha". (decidido pelo usuário em 02/12/2026)
- "Locais" lista os locais, com o número de treinos e a data do último, e "Novo local". (decidido ao aprovar)
- Um local aberto mostra o nome, com um lápis que troca o nome ou apaga o local, e as fichas, como diz a linha seguinte. (decidido ao aprovar) Para preparar um local antes do primeiro treino, abre-se uma ficha por ali e escolhe-se o local no seletor do alto. (proposta)
- Um local aberto mostra todas as fichas ativas, na mesma ordem da aba Fichas; as que já tiveram treino ali dizem o dia do último treino ali, e as outras não têm data. (decidido pelo usuário em 02/12/2026)
- A seção das fichas de um local se chama "Fichas"; uma ficha feita ali mostra "5 treinos · último em 30/11", e uma nunca feita ali só o nome. (decidido pelo usuário em 02/12/2026)
- O lápis de um local abre uma folha com o nome, para trocar, e "Apagar local" em vermelho embaixo; apagar pede confirmação e diz quantos treinos ficam "sem local". (decidido pelo usuário em 02/12/2026)
- A ficha vista num local é uma lista limpa: só o nome e o grupo muscular de cada exercício. (decidido: "deixe ela mais limpa") Um seletor no alto troca de local sem sair da ficha.
- A ficha vista num local abre na variação da vez, com uma fileira das variações quando a ficha tem mais de uma. (decidido pelo usuário em 02/12/2026)
- Tocar num exercício dessa lista abre os "Ajustes do aparelho" dele naquele local, para ver, com "Editar". (decidido ao aprovar)
- O cadastro do exercício ganha, no fim, "Ajustes do aparelho, por local": a linha do padrão e uma linha para cada local em que ele tem ajustes, com os valores em texto simples. Tocar numa linha abre a mesma folha. (decidido ao aprovar)
- A linha "Padrão" aparece sempre, com "nenhum ajuste anotado" quando o exercício não tem padrão. (decidido pelo usuário em 02/12/2026)
- Um local deixado vazio para aquele aparelho também tem a sua linha, com "nenhum ajuste neste local"; tocar nela abre a folha vazia, com "Editar". (decidido pelo usuário em 02/12/2026)

### A ficha diferente num local

- A princípio as fichas são as mesmas em qualquer local; o que muda são os ajustes e as cargas. Mas um lugar pode ter máquinas e exercícios diferentes, então dá para alterar a ficha para aquele local específico. (decidido)
- Na ficha vista num local, "Mudar a ficha neste local" abre a mesma lista da edição de uma ficha normal: arrastar para mudar a ordem, tocar num exercício, "Adicionar exercício". Tudo vale só para aquele local. (decidido: "poderemos adicionar e remover exercícios como numa ficha normal")
- Tocar num exercício abre a tela dele naquela ficha: "Trocar exercício", "Tirar da ficha", os ajustes do aparelho numa caixa com os valores, e as séries previstas com a carga e as repetições de cada uma. É ali que se cadastram os ajustes, as séries e o peso daquele local. (decidido) Tocar na caixa dos ajustes abre a folha direto nos campos. (proposta, vista por ele)
- A mesma tela, na ficha normal, mostra os ajustes marcados como "padrão". (decidido)
- O botão de baixo dessa tela é "Salvar", e não "Pronto". (decidido) Ele grava na hora o que foi mudado naquele exercício e volta para a lista. (decidido ao aprovar: "ficou ótimo") Há um caso em que não dá para gravar na hora: numa ficha que ainda está sendo criada e nunca foi salva. Ali o "Salvar" do exercício guarda as séries no rascunho e volta, e a ficha é criada pelo "Salvar" dela, como hoje; os ajustes do aparelho, que são do exercício e não da ficha, são gravados na hora mesmo assim. (proposta)
- Na ficha normal, o "Salvar" de um exercício grava a ficha inteira como está na edição: as outras mudanças ainda não salvas da lista vão junto. (decidido pelo usuário em 02/12/2026)
- Qualquer mudança feita por "Mudar a ficha neste local", seja na lista de exercícios, nas séries ou nas cargas previstas, faz o local passar a ter a sua própria ficha: uma cópia inteira da variação, com todos os exercícios e séries, e não só o que mudou. (proposta)
- Um local que foi alterado guarda a sua própria lista de exercícios e deixa de acompanhar as mudanças da ficha padrão. A ficha mostra o aviso "Diferente do padrão neste local", com o que mudou e "Voltar ao padrão". Os outros locais continuam acompanhando a ficha padrão. (proposta, vista por ele)
- "Voltar ao padrão" pede confirmação. (decidido pelo usuário em 02/12/2026)
- No fim de um treino feito num local, se ele ficou diferente da ficha (exercício trocado, tirado, acrescentado ou em outra ordem), o app oferece "Salvar esta ficha para este local?", mostrando o que mudou, com "Agora não" e "Salvar". (decidido)
- A oferta aparece só logo depois de encerrar o treino pelo app, uma vez. (decidido pelo usuário em 02/12/2026)
- A frase da oferta diz "Salvando, esta ficha passa a ser assim em Bluefit Savassi.", e não "a Ficha A", como na tela 40. (decidido pelo usuário em 02/12/2026)
- A frase da oferta é inteira, com "A ficha padrão e os outros locais não mudam." logo depois de "Salvando, esta ficha passa a ser assim em Bluefit Savassi.". (decidido pelo usuário em 02/12/2026)
- A oferta aparece depois da confirmação de encerrar, já na tela do treino encerrado, e só para um treino em andamento que tenha local; não aparece ao corrigir um treino antigo nem num treino "sem local". A comparação é entre os exercícios do treino, na ordem em que ficaram, e a ficha mostrada ao começar (a do local, ou a padrão). Um exercício pulado não conta como tirado. Séries a mais ou a menos e cargas diferentes não disparam a oferta. Salvando, os exercícios que já estavam na ficha mantêm as suas séries previstas, e um exercício novo entra com as séries como foram feitas no treino. (proposta)
- Ao começar um treino num local, a "Conferir o treino" mostra a ficha daquele local, se ele tiver a sua. (proposta)
- O Hoje, o calendário e a aba Fichas mostram sempre a ficha padrão; a lista de um local só aparece na "Conferir o treino", com o local escolhido. (decidido pelo usuário em 02/12/2026)
- No primeiro treino de um exercício num local que tem a sua ficha, com carga prevista para ele, essa carga vem antes da última vez em outro lugar. (decidido pelo usuário em 02/12/2026)
- A ficha de um local é por variação: num local alterado, cada variação da ficha guarda a sua lista. A vez da variação continua sendo uma só, da ficha, qualquer que seja o local. Apagar uma variação da ficha padrão apaga também as listas dela nos locais; arquivar a ficha arquiva tudo junto. (proposta)
- Duplicar uma ficha ou uma variação não copia as listas dos locais. (decidido pelo usuário em 02/12/2026)
- As mudanças na ficha de um local não entram no histórico de alterações da ficha, que continua contando só a ficha padrão. (proposta)

## O que muda no banco

Esta é a primeira mudança de banco desde a 0.4.0, e os celulares têm dados reais. Vale a regra de sempre: migração nova, nunca editar uma antiga; o APK é assinado com a mesma chave e instalado por cima; a prova de atualização no emulador compara o banco antes e depois.

O que precisa ser guardado, para o plano decidir a forma (proposta):

- o tipo de carga do exercício, e, em cada série feita, como a carga foi anotada;
- os locais (nome);
- o local de cada treino, vazio nos treinos antigos e nos "sem local";
- os ajustes do aparelho: exercício, local (vazio para o padrão), ordem, nome e valor;
- a ficha de um local: para uma variação de uma ficha e um local, a lista de exercícios com as séries previstas, quando ela foi alterada.

Como o plano decidiu guardar o tipo de carga (proposta, do plano):

- O tipo fica em `exercises.load_type` e em cada linha de `workout_sets.load_type`. Na série feita, a coluna diz como a carga anotada foi escrita. Uma série por fazer guarda o tipo do exercício do dia em que a linha nasceu, e ninguém lê esse valor até ela ser feita: a tela usa o tipo atual do exercício.
- As séries previstas das fichas não têm coluna de tipo, e a carga prevista não tem tipo próprio: é um número que vale no tipo que o exercício tem na hora em que é lido.

Como o plano decidiu guardar os locais e os ajustes (proposta, do plano):

- A tabela `places` guarda o nome do local, único sem diferença de maiúsculas e acentos.
- A tabela `machine_settings` tem uma linha por exercício e local, ou local nulo para o padrão, com a lista de nome e valor num texto JSON. A lista vazia de um local é o local deixado vazio de propósito, e o padrão nunca fica vazio.
- A coluna `workouts.place_id` guarda o local do treino; nos treinos que já existem fica nula, "sem local".
- Apagar um local deixa os treinos dele sem local e leva os ajustes dele; a parte 5 acrescenta a ficha.

O que não muda: as fichas, os treinos e as séries já gravados continuam valendo como estão; nenhum valor antigo é recalculado.

## Caminhos considerados

- **Pé da tela de execução.** "Concluir série" preso embaixo sem nenhuma navegação (A); o mesmo, com duas setas no alto (B, escolhido); o botão maior dentro do cartão, com as setas no alto (C). Ele escolheu a B: o polegar alcança a ação principal e ainda dá para ir ao exercício vizinho sem sair para o resumo.
- **Sinal de remover.** Sete formas: X ou lixeira, cheios, em fundo escuro ou claros; uma etiqueta "Remover"; o halter virando o X. Ele pediu para ver na tela a 1 (X vermelho cheio) e a 4 (lixeira vermelha cheia) e ficou com a 1.
- **Série já feita.** "Desfazer", voltando a série a por fazer (como era), ou remover de vez. Ele achou "desfazer série" um texto ruim e escolheu que remover tire a série do treino.
- **Tipo de carga no treino.** O texto "cada lado" sob o número (A), a marca "×2" (B), ou uma frase com a soma (C, escolhido), porque é a única que mostra o que o app vai contar. O seletor, primeiro desenhado no "kg", foi para a frase.
- **Treinos antigos e o tipo de carga.** Perguntar ao marcar o exercício, valer só daqui para a frente (escolhido), ou dobrar tudo.
- **Volume da semana.** Barras por grupo (A, escolhido), semanas lado a lado com os grupos embaixo (B), ou só números (C).
- **Ajustes na tela do exercício.** Uma caixa sempre à mostra; a caixa recolhida que abre no lugar; um botão que abre a folha (escolhido). Com o tipo de carga no cartão, a caixa, mesmo recolhida, empurrava as repetições para baixo do botão do pé da tela.
- **Menu do exercício.** Um botão novo com dois itens, deixando "Trocar" e "Pular" no lápis do alto; ou todas as ações num botão só, sem o lápis (escolhido).
- **Evolução e os locais.** Escolher o local (A, escolhido) ou uma linha por local no mesmo gráfico (B).
- **Fichas e locais.** Uma ficha de cada local, ou as mesmas fichas em todo lugar com a possibilidade de alterar para um local (escolhido).

## Fica de fora

- Juntar ou renomear exercícios entre locais, e comparar locais lado a lado.
- A lista de pesos disponíveis em cada academia (halteres, anilhas): "pesos" aqui é a carga usada em cada aparelho.
- Endereço, mapa ou localização automática do local.
- O volume da semana por local.

## Para quem for construir

- São cinco partes que se apoiam umas nas outras nesta ordem: (1) as oito mudanças pequenas e a tela de execução com o menu do exercício, sem banco; (2) o tipo de carga; (3) o volume da semana; (4) os locais, com a carga e os ajustes por local e a evolução por local; (5) a tela dos locais e a ficha por local. As partes 2, 4 e 5 mexem no banco. (proposta)
- A regra do que é um exercício feito (`isExerciseDone`) e a de "só série de trabalho conta" não mudam.
- As regras de cálculo (dobro do trabalho, conversão da "última vez" entre os tipos, trabalho da semana por grupo, diferenças entre semanas, o que mudou entre a ficha e o treino) ficam em `src/domain/`, sem banco e sem tela, com testes.
- Os títulos de treino continuam saindo de `workoutTitle` e companhia; o local não entra no título, aparece ao lado. (proposta)
- Nenhuma cor nova fora de `src/theme/tokens.ts`; os ícones novos (três pontos deitados, o alfinete do local) entram por `src/ui/Icon.tsx`.
- O teclado de números, o cronômetro, a tela acesa e a pausa não mudam de comportamento; só mudam de lugar na tela.
- O trabalho da semana passa por `setsWork`, e o dobro dos exercícios "cada lado" da parte 2 chega a ele sem mudança na conta. (proposta, do plano)
