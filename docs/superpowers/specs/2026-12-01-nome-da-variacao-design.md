# fit-track — nome próprio para cada variação

Desenho curto de uma mudança pequena, para construir depois das quatro entregas. Tela de referência: [telas/20-nome-da-variacao](telas/20-nome-da-variacao.html), opção A.

Cada item está marcado como "decidido" (dito pelo usuário) ou "proposta" (preenchido pelo Claude, para o usuário confirmar).

Situação: desenho aprovado pelo usuário em 01/12/2026. Ele pediu no mesmo dia que seja construído ANTES da entrega 4 (análises), logo depois da entrega 3.

## Por quê

Hoje cada variação de uma ficha recebe um rótulo automático: "A1" e "A2" numa ficha chamada "Ficha A", ou o nome da ficha com um número ("Ficha Teste 1") em qualquer outro caso. O usuário quer dar um nome que diga o que a variação é, como "Foco peito" e "Foco costas". (decidido)

## O que muda

- O rótulo automático fica mais curto nas fichas que não se chamam "Ficha" e uma letra: em vez do nome da ficha com um número ("Peito e costas 1"), só o número ("1", "2"). O título passa de "Peito e costas, variação Peito e costas 1" para "Peito e costas, variação 1". Fichas do tipo "Ficha A" continuam com "A1" e "A2". (decidido em 01/12/2026: "encurtar automático") Os treinos já feitos guardam o rótulo antigo e continuam com o título que tinham. (proposta)

- Na tela de editar ficha, logo abaixo das abas das variações, há um campo "Nome desta variação", um por variação. (decidido, opção A da tela 20)
- O campo já vem preenchido com o nome automático de hoje ("A1"). Se o usuário mudar, fica o que ele escreveu; se não mexer, continua o automático. Não há texto "(automático)". (decidido)
- O nome escolhido substitui o rótulo automático em todo lugar em que a variação aparece: abas da edição, etiquetas do card na lista de fichas, abas de "Conferir o treino", folha de trocar de ficha, histórico de alterações da ficha e "Usado em" no cadastro do exercício. (decidido)
- Título do treino e da linha na tela Hoje: "Ficha A, Foco peito" quando a variação tem nome; "Ficha A, variação A1" quando não tem, como hoje. (decidido, quadro 4 da tela 20)
- Uma ficha pode ter variações com nome e sem nome ao mesmo tempo, e fichas com nome convivem com fichas sem nome. (decidido, quadro 3)
- Ficha de uma variação só: o campo "Nome desta variação" aparece do mesmo jeito. Se o usuário der um nome, o título do treino passa a mostrá-lo ("Ficha C, Pernas"); se não mexer no campo, o título continua só o nome da ficha ("Ficha C"), como hoje. (decidido em 01/12/2026: o plano tinha deixado o título sempre só com o nome da ficha, e o usuário escolheu mostrar o nome)

## Regras

- Até 20 caracteres, sem espaços nas pontas. (decidido em 01/12/2026)
- O nome é obrigatório: salvar a ficha com o campo vazio dá erro no próprio campo, e a pessoa precisa escrever um nome. (decidido; "se ficar sem nome dá erro, a pessoa precisa definir um nome", 01/12/2026) Texto do erro: "Dê um nome a esta variação." (proposta)
- Escrever exatamente o nome automático conta como não ter dado nome: se a ficha mudar de nome depois, o rótulo acompanha. (proposta)
- Duas variações da mesma ficha não podem ter o mesmo nome; o aviso aparece no campo ao salvar. (decidido em 01/12/2026; o texto do aviso é proposta: "Já existe uma variação com este nome nesta ficha.")
- Mudar o nome de uma variação é uma alteração da ficha como outra qualquer: gera uma versão nova e aparece no histórico de alterações ("variação A1 passou a se chamar Foco peito"). (decidido em 01/12/2026)
- Treinos já feitos não mudam: cada treino guarda o nome que a variação tinha no dia. (decidido em 01/12/2026; o app já grava isso em cada treino)
- Onde só cabe uma marca curta, como a letra da ficha no calendário, nada muda. (proposta)
- Abas com nomes compridos rolam para os lados, como já acontece com muitas variações. (proposta)

## Fica de fora

- Renomear o rótulo automático em si (trocar "A1" por outro padrão).
- Nome por variação em treinos antigos.
- Qualquer mudança na regra de alternância entre variações.

## Caminhos considerados

1. **O nome substitui o rótulo (escolhido).** Onde havia "A1" passa a haver "Foco peito". Usa o mesmo espaço de hoje e o nome escolhido diz mais que o rótulo.
2. **O nome acompanha o rótulo** ("A1 · Foco peito"). Mantém a referência automática sempre à vista, mas ocupa mais espaço justamente nas telas mais apertadas: com dois nomes as abas já não cabem, e o título na tela Hoje é cortado mais cedo. Descartado pelo usuário ao ver a tela 20.
3. **Guardar sempre um texto, mesmo quando é o automático.** Mais simples de ler no banco, mas o rótulo deixaria de acompanhar a ficha quando ela muda de nome. Descartado: guarda-se o nome só quando o usuário escolheu um.

## Para quem for construir

- A variação ganha um campo de nome opcional no banco, por uma migração nova que só acrescenta a coluna. Variações existentes ficam sem nome, isto é, com o rótulo automático. Nunca editar migração já aplicada: o celular do usuário tem dados reais.
- O rótulo de uma variação passa a ser "o nome dado, ou então o automático", calculado num único lugar, o mesmo que hoje calcula o automático.
- O retrato de cada versão da ficha e a cópia que cada treino recebe ao iniciar passam a carregar o nome.
- O plano de construção é escrito quando a entrega 3 estiver fechada, porque a tela Hoje e os títulos mudam nela e o plano precisa dos nomes finais do código. A entrega 4 (análises) vem depois e já nasce usando o nome da variação.
