# Redesign (branch `feat/ui-ux-redesign`): pendências em aberto

Pontos que o usuário ainda vai decidir ou que pediu para corrigir nesta branch. Ler antes de validar a branch e antes de juntá-la à `main`. Quando um ponto for decidido, registrar a decisão no documento de desenho (`2026-12-02-ajustes-depois-da-1.0-design.md`), marcada como _decidido_ ou _proposta_, e tirar o ponto daqui.

## Em aberto: a decidir

- **Tela 136, cartão do treino na aba Treinos (status, local e subficha).** O usuário ainda não decidiu. Pedido de 04/12/2026: "eu queria ver algumas variações da opção 3, talvez se o ícone foi a que eu mais gostei, talvez com o status em tag no lado direito, talvez o status com tag em cima".
  - Base: a opção 3 da tela 136, "Trilho de cor + ícone de status". O ícone de status foi do que ele mais gostou.
  - A desenhar, numa tela nova numerada, com as opções lado a lado e sem alterar a 136:
    - a opção 3 com o status em tag no lado direito;
    - a opção 3 com o status em tag em cima.
  - Esperar a escolha antes de construir.

## A corrigir

- **Folhas que sobem de baixo ficam em cima dos botões do Android.** Pedido de 04/12/2026: "me incomoda bastante". Exemplo: no "Sair sem salvar?", o botão "Continuar editando" fica em cima da barra de navegação do Android.
  - Pista, ainda não confirmada: esse diálogo é o `ConfirmDialog` (`src/ui/ConfirmDialog.tsx`), com `paddingBottom: 26` fixo e sem somar a altura da barra do Android. O `OptionSheet` soma essa altura (`SafeAreaInsetsContext`).
  - Verificar todas as folhas, diálogos e rodapés de baixo, no tema Oceano e no Clássico.
  - Mudar só o espaço de baixo, sem mudar o resto do novo design. Mostrar antes e depois ao usuário.
- **Regra para toda verificação no emulador:** ligar a navegação por 3 botões do Android, que é a que o usuário usa. Conferir que nada fica embaixo ou em cima desses botões.
