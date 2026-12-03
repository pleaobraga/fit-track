# fit-track — telas

Desenhos das telas do app Android, no estilo "Anilha". Acompanham o documento [2026-11-30-fit-track-design.md](../2026-11-30-fit-track-design.md), que traz as regras de comportamento.

Cada tela existe em dois formatos: um `.html`, que abre direto no navegador, e um `.png`, para ver sem abrir nada.

Todas estão na paleta final, escolhida pelo usuário na rodada de cores: fundo preto puro, com amarelo para destaque e séries de trabalho, azul para aquecimento; as repetições, que eram verdes, voltaram a ser brancas em 30/11/2026. Os valores exatos estão no documento de desenho.

Atualizado em 30/11/2026.

## Telas

| Arquivo | O que mostra | Situação |
| --- | --- | --- |
| [01-comecar-treino](01-comecar-treino.html) | Tela inicial com a ficha programada, "Conferir o treino" e troca de ficha | Aprovada |
| [02-registrar-serie-e-pausar](02-registrar-serie-e-pausar.html) | Registro de série com a barra de anilhas, e o treino pausado com "Encerrar" e "Continuar" | Aprovada |
| [03-nao-concluido-e-toasts](03-nao-concluido-e-toasts.html) | Treino não concluído e os dois toasts | Vista pelo usuário, sem pedido de mudança |
| [04-calendario](04-calendario.html) | Calendário por dia, semana e mês | Aprovada |
| [05-fichas](05-fichas.html) | Lista de fichas, edição, séries previstas e histórico de alterações | Aprovada |
| [06-arquivar-ficha](06-arquivar-ficha.html) | Menu de três pontos da ficha, toast com "Desfazer" e lista de fichas arquivadas | Aprovada |
| [07-exercicios](07-exercicios.html) | Lista de exercícios, evolução de um exercício com gráficos, e cadastro | Aprovada |
| [08-grupo-muscular-novo](08-grupo-muscular-novo.html) | "Outro" no grupo muscular abre um campo para criar um grupo novo | Aprovada |
| [09-analises-e-configuracoes](09-analises-e-configuracoes.html) | Histórico de treinos, análise de um treino, simulador de trabalho e configurações | Aprovada |
| [10-treino-estilo-final](10-treino-estilo-final.html) | Registrar série com a origem da carga, digitar o valor direto, um aquecimento a mais e o resumo do treino | Aprovada |

| [11-icone](11-icone.html) | Ícone do app: barra com anilhas dentro de um anel de progresso | Aprovado |
| [12-adicionar-exercicio](12-adicionar-exercicio.html) | Tela de adicionar exercício, com busca, filtros e criação quando não encontra | Aprovada |
| [13-treino-estados-complementares](13-treino-estados-complementares.html) | Seis estados do treino que as telas anteriores não mostravam: Hoje antes do calendário, treino em andamento, corrigir série feita, lista de não concluídos, treino concluído e ficha arquivada para consulta | Aprovada |
| [14-planejamento-estados-complementares](14-planejamento-estados-complementares.html) | Oito estados do planejamento e do calendário que as telas 01 e 04 não mostravam: Hoje depois de "Não fui", dia de descanso, semana com dias passados, dia futuro, dia com falta, dia sem treino, lançar treino em data passada e ajustar o horário | Aprovada em 30/11/2026 |
| [15-analises-estados-complementares](15-analises-estados-complementares.html) | Cinco estados das análises que as telas 07 e 09 não mostravam: simulador partindo de um exercício, três combinações, histórico vazio, exercício nunca feito e análise de um treino não concluído | Aprovada em 30/11/2026 |
| [16-series-em-tabela](16-series-em-tabela.html) | O que vai escrito sob as anilhas: uma tabelinha por série, com as colunas da última vez e de hoje e as linhas de carga e repetições. Pedido do usuário em 30/11/2026 | Aprovada (quadros 1 a 3, o 3 já com a tabela no resumo; o quadro 4 é a alternativa que ficou de fora) |
| [17-icone-de-descanso](17-icone-de-descanso.html) | Sete opções de ícone para o dia de descanso, no lugar da lua | Escolhida a opção B, bateria carregando |
| [18-series-como-halter](18-series-como-halter.html) | Cada série desenhada como um halter no lugar da anilha: a forma atual e duas opções (deitado e em pé), no registro da série e no resumo. Pergunta do usuário em 30/11/2026 | Escolhida a opção B, halter deitado, que passa a valer em todas as telas |
| [19-esconder-comparacao](19-esconder-comparacao.html) | Botão com ícone, na tela de registrar série, que mostra ou esconde a comparação com a última vez; escondida, a tabela passa a ter "carga" e "reps" como colunas e os valores de hoje na linha de baixo. Pedido do usuário em 30/11/2026 | Aprovada, com o ícone A (relógio com seta). A comparação abre escondida e volta a ficar escondida a cada exercício; o formato sem comparação vale para todas as outras telas |
| [20-nome-da-variacao](20-nome-da-variacao.html) | Para depois das quatro entregas: nome próprio para cada variação de ficha ("Foco peito", "Foco costas"), em duas opções: o nome substitui o rótulo automático, ou o acompanha | Aprovada a opção A em 01/12/2026, com o campo já preenchido com o nome automático; a construir depois das quatro entregas |
| [21-exercicio-por-tempo](21-exercicio-por-tempo.html) | Para depois das quatro entregas: exercício medido por tempo, como a prancha. Cadastro com "Como se mede", séries previstas com tempo, o cartão da série em duas etapas (cronômetro ou digitar o tempo, depois a carga), troca de medida série a série pelo seletor da unidade, resumo e análises | Aprovada em 01/12/2026; a construir depois das quatro entregas |
| [22-reordenar-exercicios](22-reordenar-exercicios.html) | Mudar a ordem e os exercícios do treino: na "Conferir o treino", arrastando pela alça; no "Resumo do treino", num modo de edição aberto pelo lápis ao lado do botão de pausar, em que dá para arrastar, trocar, tirar e adicionar, com "Salvar alterações" no lugar de "Continuar". A ficha cadastrada não muda | Aprovada em 01/12/2026, na terceira versão; a construir antes da entrega 4 |
| [23-toasts](23-toasts.html) | Os três tipos de toast (sucesso, aviso novo em azul, erro), que fecham arrastando para o lado, sem botão de fechar. Pedido do usuário em 01/12/2026 | Aprovada em 01/12/2026; a construir antes da entrega 4 |
| [24-encerrar-treino](24-encerrar-treino.html) | Quando todas as séries estão feitas, o botão de baixo do resumo vira "Encerrar treino" e, na tela de registrar série, o "Próximo" dá lugar a ele; pede confirmação e abre o treino concluído | Aprovada em 01/12/2026, na segunda versão; a construir antes da entrega 4 |
| [25-editar-na-tela-do-exercicio](25-editar-na-tela-do-exercicio.html) | Tela de registrar série com um botão de editar ao lado do pausar, que guarda "Trocar exercício" e "Pular" (este pede confirmação), e com "Anterior" e "Próximo" sempre no fim da página | Aprovada em 01/12/2026; a construir antes da entrega 4 |
| [26-cartao-da-serie-alinhado](26-cartao-da-serie-alinhado.html) | Cartão da série mais alto e alinhado: a forma de hoje e três opções | Escolhida a opção A sem os rótulos, em 01/12/2026; a construir antes da entrega 4 |
| [27-ultima-vez-com-setas](27-ultima-vez-com-setas.html) | A linha "última vez" do cartão da série mais para baixo, com triângulos verde e vermelho comparando carga e repetições com a última vez: três opções | Escolhida a opção A em 01/12/2026 (última vez e setas na mesma linha; sem treino anterior, "última vez --"); a construir antes da entrega 4 |
| [28-icone-de-parar](28-icone-de-parar.html) | Opções de ícone para "Encerrar treino", "Encerrar" e "Parar", no lugar do quadrado | Escolhidas em 01/12/2026: E (círculo com visto) para "Encerrar treino"; B (quadrado no círculo) para "Parar" e para o "Encerrar" depois de pausar |
| [29-evolucao-pela-ordem](29-evolucao-pela-ordem.html) | Evolução de um exercício levando em conta a ordem em que ele foi feito no treino: a tela de hoje e três opções | Aprovada em 01/12/2026: opção A, na forma do quadro "Opção A completa" da segunda fileira (linha para a maior carga, barras para o trabalho, sem troca de formato) |
| [30-evolucao-em-numeros](30-evolucao-em-numeros.html) | Evolução de um exercício em números, sem gráfico, com setas para cima e para baixo: comparação com a vez anterior ou com a mesma posição, e resumo por posição | Aprovada em 01/12/2026, com mais espaço entre as linhas; a chave larga saiu (ver tela 32) |
| [31-exportar-csv](31-exportar-csv.html) | Exportar os dados de um exercício em CSV (botão no lugar do lápis da tela de evolução, o que exportar, para onde vai e como fica o arquivo) e três opções de onde fica o cadastro do exercício | Aprovada em 01/12/2026 a fileira de cima (exportar); a de baixo perdeu o sentido: o cadastro continua na aba Exercícios (ver tela 32) |
| [32-onde-ficam-as-analises](32-onde-ficam-as-analises.html) | Onde ficam as análises: a aba Exercícios como hoje, a aba Análises com o seletor Treinos, Exercícios e Simulador, a evolução de um exercício dentro dela, e dois jeitos de juntar gráfico e números | Aprovada em 01/12/2026: análises só na aba Análises; "jeito 2", com a chave pequena na barra de cima ao lado do exportar (proposta B da terceira fileira) |
| [33-descanso-entre-series](33-descanso-entre-series.html) | O campo "Descanso entre séries" da ficha com relógio: duas formas de digitar o tempo e, na segunda fileira, a forma escolhida | Escolhida em 01/12/2026 a segunda fileira: continua uma lista (de 01:00 a 03:00, sem os tempos menores que um minuto), com o relógio no campo, o tempo como 01:30 e "__:__" quando vazio; a construir depois da entrega 4 |
| [34-variacoes-so-quando-ligadas](34-variacoes-so-quando-ligadas.html) | A edição da ficha sem as abas de variação até o usuário querer: a tela de hoje e duas opções (botão "+ Variação de ficha" ou chave "Variação de ficha") | Escolhida a opção B, a chave, em 01/12/2026; aberta, o título é "Variações de ficha"; a construir depois da entrega 4 |
| [35-dia-so-com-o-feito](35-dia-so-com-o-feito.html) | O dia do calendário mostrando só as séries feitas de um treino: a tela de hoje e duas opções e, na terceira fileira, a forma pedida pelo usuário: só o feito, com um cartão que se expande com os exercícios não feitos | Aprovada em 01/12/2026 a terceira fileira, sem riscar o nome do exercício pulado; a construir depois da entrega 4 |
| [36-tela-de-execucao](36-tela-de-execucao.html) | A tela de registrar série sem "Anterior" e "Próximo" embaixo, com o "Concluir série" em destaque (três opções e a tela de hoje), o que o botão de baixo vira ao terminar o exercício, com o cronômetro e no fim do treino, e apagar uma série segurando o halter, sem o ⋮. Pedidos do usuário em 02/12/2026, depois da versão 1.0.0 | Escolhidos em 02/12/2026: a opção B ("Concluir série" grande no pé da tela, setas pequenas no alto), com o botão de baixo que vira "Próximo exercício", "Parar" e "Encerrar treino"; para apagar, o X vermelho cheio ao segurar o halter (opção 1 das sete), "Remover série" valendo para série feita ou por fazer e tirando a série do treino, e "Remover série" escrito no cartão ao tocar numa série feita. Aprovada em 02/12/2026 ("está ótimo, aprovado") |
| [37-volume-da-semana](37-volume-da-semana.html) | Tela nova das análises: o volume (trabalho) da semana por grupo muscular, como quarta escolha do seletor da aba Análises, em três opções: barras por grupo, semanas lado a lado e só números. Pedido do usuário em 02/12/2026 | Escolhida a opção A em 02/12/2026 ("gostei da A"): barras por grupo, com o trabalho em quilos em destaque e as séries ao lado |
| [38-carga-por-lado](38-carga-por-lado.html) | Tipo de carga, peso total ou cada lado: o campo novo "Tipo de carga" no cadastro do exercício; no treino, um seletor na frase sob a carga ("cada lado" ou "peso total", nunca no "kg") com a soma em amarelo, a folha "Tipo de carga" para trocar ali mesmo, e a "última vez", o número preenchido e as setas acompanhando o tipo escolhido. O trabalho conta em dobro; vale só para as séries novas; trocar no treino vale para o exercício dali em diante e atualiza o cadastro. Pedido do usuário em 02/12/2026 | Aprovada em 02/12/2026, depois de quatro acertos pedidos por ele (nome do campo, seletor na frase, "última vez" acompanhando, respiro e alinhamento do cartão) |
| [39-local-do-treino](39-local-do-treino.html) | O local do treino: o campo "Local" na "Conferir o treino" e a folha para escolher ou criar o local; na tela do exercício, a "última vez aqui" com o peso do último treino no mesmo local, e um botão de menu (três pontos deitados) com todas as ações do exercício: os ajustes do aparelho naquele local, a comparação com a última vez, trocar e pular, sem o lápis no alto; a folha dos ajustes (cada ajuste é um nome e um valor; "Altura do banco" e "Encosto" vêm por padrão e dá para adicionar quantos quiser); a primeira vez num local novo; e duas formas de a evolução de um exercício separar os locais. Já com o tipo de carga da tela 38 no cartão. Pedido do usuário em 02/12/2026: ele treina em academias diferentes e as máquinas variam | Em conversa. Decidido por ele em 02/12/2026: ajustes com nome e valor, dois por padrão e quantos quiser; os ajustes atrás de um botão, que é o menu do exercício, com três pontos deitados, juntando o histórico e as ações do lápis (o lápis sai do alto); "Cancelar" e "Salvar" lado a lado na folha, com mais espaço acima; sem aviso de "primeira vez neste local"; a evolução leva o local em conta. A folha dos ajustes abre só para ver, com "Fechar" e "Editar"; os campos aparecem ao tocar em "Editar". As telas do treino foram aprovadas em 02/12/2026 ("está ótimo as telas"). A evolução de um exercício separa os locais pela opção A, escolher o local (decidido em 02/12/2026). A linha da última vez no cartão é sempre "última vez" (decidido em 02/12/2026): nada de "última vez aqui" (quadro 3) nem de "em Smart Fit Centro" (quadro 7); a referência de outro local fica "última vez 60 kg × 10", sem seta |
| [40-locais](40-locais.html) | Os locais fora do treino: o botão "Locais" no alto da aba Fichas, a lista dos locais, um local aberto com as fichas já feitas ali, e a ficha vista num local, em lista limpa (nome e grupo); os ajustes de um exercício fora do treino (pela ficha de um local e pelo cadastro do exercício); como um local novo começa pelo padrão (carga e ajustes), mudados durante o treino; e a ficha alterada para um local específico, pela tela da ficha no local ou salvando no fim do treino. Pedido do usuário em 02/12/2026 | Em conversa. Decidido por ele em 02/12/2026: as duas primeiras fileiras ("achei excelente"), a lista limpa, o local novo que usa o padrão como base (o padrão como desenhado), as fichas iguais em qualquer local mas alteráveis para um local específico, salvar a ficha do local no fim do treino, a ficha de um local editada como uma ficha normal, os ajustes do aparelho cadastrados junto das séries e do peso na tela do exercício da ficha (imagens 15 e 16), e os ajustes padrão também na ficha normal, que é a referência das outras (imagem 17). As imagens são numeradas. Decidido por ele em 02/12/2026, valendo sobre o desenho: um local aberto (imagem 3) mostra todas as fichas ativas, na mesma ordem da aba Fichas, e só as já feitas ali dizem o dia do último treino ali. A frase da oferta do fim do treino (imagem 19) diz "Salvando, esta ficha passa a ser assim em …", e não "a Ficha A". O botão amarelo da aba Fichas (imagem 1) é "Nova", como desenhado, e não mais "Nova ficha" |
| [41-botao-do-pe](41-botao-do-pe.html) | Tamanhos do botão do pé da tela de registrar série | Decidido: opção B, 56 de altura, letra 18 (1.2.1) |
| [42-aquecimento-e-trabalho](42-aquecimento-e-trabalho.html) | Altura de "Aquecimento / Trabalho" no cartão da série | Decidido: opção C, 34 de altura (1.2.1) |
| [43-titulo-do-exercicio](43-titulo-do-exercicio.html) | Tamanho do nome do exercício na tela de registrar série | Decidido: opção B, letra 30 (1.2.1) |
| [44-tipo-de-carga-na-ficha](44-tipo-de-carga-na-ficha.html) | O tipo de carga nas séries previstas da ficha | Caminho até a tela 46 |
| [45-tirar-exercicio-da-ficha](45-tirar-exercicio-da-ficha.html) | Tirar um exercício da ficha deslizando a linha ("Tirar" em vermelho) | Decidido (1.3.0) |
| [46-seletor-na-coluna](46-seletor-na-coluna.html) | O título da coluna da carga vira o seletor "Peso total ⌄ / Cada lado ⌄" | Decidido (1.3.0) |
| [47-aviso-sobre-a-folha](47-aviso-sobre-a-folha.html) | O aviso no alto com uma folha aberta | Decidido: opção B (1.3.0) |
| [48-local-na-lista-da-evolucao](48-local-na-lista-da-evolucao.html) | O local na lista de treinos da evolução de um exercício | Decidido: opção B (1.3.0) |
| [49-tempo-no-cartao](49-tempo-no-cartao.html) | O tempo da série como relógio ("1:02 min ⌄") | Decidido: opção A (1.3.1) |
| [50-local-na-semana](50-local-na-semana.html) | O local de cada treino na semana do calendário | Decidido (1.3.1), com o ícone do dia |
| [51-ultima-vez-no-alto](51-ultima-vez-no-alto.html) | A linha "última vez" trocada de lugar no cartão | Recusado: ficou como estava |
| [52-setas-ao-lado-do-numero](52-setas-ao-lado-do-numero.html) | Setas da diferença ao lado do número, sem a frase "última vez" | Caminho até a 58; substituído |
| [53-seta-a-direita](53-seta-a-direita.html) | Variações das setas e dos botões do cartão | Caminho até a 58 |
| [54-botoes-juntos-a-direita](54-botoes-juntos-a-direita.html) | Botões + e − empilhados à direita | Caminho até a 58 |
| [55-botoes-empilhados-estilos](55-botoes-empilhados-estilos.html) | Estilos do bloco de botões | Caminho até a 58 |
| [56-bloco-amarelo-e-peso-total](56-bloco-amarelo-e-peso-total.html) | Bloco amarelo e lugar do "peso total" | Caminho até a 58 |
| [57-diferenca-junto-do-numero](57-diferenca-junto-do-numero.html) | A diferença para a última vez junto do número | Caminho até a 58 |
| [58-peso-total-sob-o-numero](58-peso-total-sob-o-numero.html) | "peso total ⌄" sob o número, nunca além do "kg" | Aprovado e construído em 03/12; substituído na 1.3.1 pela 69/71 |
| [59-bloco-mais-e-menos](59-bloco-mais-e-menos.html) | "+" e "−" amarelos no bloco | Construído e depois substituído pela 69/71 |
| [60-bloco-centrado-com-peso-total](60-bloco-centrado-com-peso-total.html) | O bloco centrado no número com o seletor | Construído e depois substituído pela 69/71 |
| [61-bloco-de-48](61-bloco-de-48.html) | Cada metade do bloco com 56 × 48 | Construído e depois substituído pela 69/71 |
| [62-bloco-a-esquerda](62-bloco-a-esquerda.html) | O bloco à esquerda | Recusado |
| [63-cartao-sem-rolar](63-cartao-sem-rolar.html) | Como o cartão cabe sem rolar: hoje, navegação no cabeçalho, aquecimento/trabalho fora do cartão | Caminho; a 69/71 resolveu |
| [64-navegacao-no-cabecalho](64-navegacao-no-cabecalho.html) | Variações da navegação no cabeçalho, pausa preenchida, grupo antes de "3 séries" | Caminho; o grupo antes de "3 séries" ficou |
| [65-proximo-no-menu](65-proximo-no-menu.html) | Anterior e próximo exercício dentro do menu ••• | Caminho até a 73 |
| [66-pausa-mais-fina](66-pausa-mais-fina.html) | Largura das barras do ícone de pausa preenchido | Decidido: quadro 2, barras de 6 (1.3.1) |
| [67-editar-numa-tela-propria](67-editar-numa-tela-propria.html) | Ideia dele: cartão sem + e −, cada número editado numa tela própria | Aprovado (a ideia); cartão lado a lado = quadro 3 |
| [68-edicao-sem-cabecalho](68-edicao-sem-cabecalho.html) | A tela de edição só com a seta ‹, botões com o passo escrito e o teclado | Decidido (1.3.1) |
| [69-sem-botoes-e-sem-setas](69-sem-botoes-e-sem-setas.html) | O cartão sem botões com o alto sem setas e o menu com anterior/próximo | Decidido: quadros 3 e 4 (1.3.1) |
| [70-tempo-mais-e-menos-5s](70-tempo-mais-e-menos-5s.html) | Botões do tempo "−5 s / +5 s" | Decidido: quadro 2 (1.3.1) |
| [71-lado-a-lado-numeros-largos](71-lado-a-lado-numeros-largos.html) | O cartão lado a lado com os números mais largos | Decidido (1.3.1) |
| [72-cor-do-anterior-e-proximo](72-cor-do-anterior-e-proximo.html) | Cor de anterior/próximo no menu | Caminho até a 73 |
| [73-anterior-e-proximo-no-fim](73-anterior-e-proximo-no-fim.html) | Anterior e próximo no fim do menu | Decidido: quadro 2, em amarelo (1.3.1) |
| [74-cartao-blocos-tateis](74-cartao-blocos-tateis.html) | Cartão da série em dois blocos táteis simétricos, seletor de tipo rebaixado e rodapés separados | Decidido: opção B (1.3.2) |
| [75-tema-oceano](75-tema-oceano.html) | Tema Oceano (padrão, azul-marinho com turquesa-água) e seletor de tema em Configurações preservando o Clássico | Decidido (1.3.2) |

Os arquivos do ícone estão em [icone/](icone/): `icone.svg` (completo), `icone-frente.svg` (camada da frente, sem fundo), `icone-uma-cor.svg` (para ícones temáticos) e `icone-512.png`.

A tela `10` substitui quatro desenhos antigos, feitos antes de o estilo final ser fechado. Os comportamentos que eles registravam continuam valendo e estão no documento de desenho.

## O que falta

- A aprovação do documento de desenho pelo usuário. A lista de exercícios pré-carregados já está fechada, no anexo A.

As durações estimadas que aparecem nas telas ("cerca de 44 min") são ilustrativas. Os valores padrão decididos depois são 1 minuto por série e 2 minutos de descanso.

## Diferenças pequenas entre telas

Algumas telas foram aprovadas antes de decisões posteriores e ainda mostram o desenho anterior num detalhe. Vale o que está no documento de desenho.

- Em `02`, a tela de registro ainda traz "Exercício 2 de 4, costas" em texto. O formato atual, com a tag do grupo muscular, está em `10`.
- Em `06`, o menu da ficha não mostra "Excluir ficha", porque a ficha do exemplo já foi usada em treinos. A opção só aparece para fichas nunca usadas.
- Nas telas `03` e `04`, as barras de anilhas por exercício ainda não mostram o comportamento de deslizar quando há muitas séries. Ele está desenhado no resumo do treino, em `10`.

## Rascunhos

Todas as versões intermediárias, inclusive as descartadas, estão em `.superpowers/brainstorm/` na raiz do projeto. Servem só como registro do caminho; a referência são as telas desta pasta.
