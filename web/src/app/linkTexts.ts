import type { FailReason, LinkState } from '../link/receiver';

/** Why the link failed, as the page says it. */
export function failText(reason: FailReason): string {
  switch (reason) {
    case 'newer-app':
      return 'Os dados vêm de uma versão mais nova do app. Recarregue a página e tente de novo.';
    case 'broken':
      return 'Os dados chegaram com defeito e não foram guardados. Tente de novo.';
    case 'no-identity':
    case 'protocol':
      return 'O app do celular precisa ser atualizado para ligar a este computador.';
    case 'size':
      return 'Os dados passam de 200 MB, mais do que este computador recebe.';
    case 'other':
      return 'Os dados que chegaram não são do celular que leu o código. Tente de novo.';
    case 'server':
      return 'Não deu para criar o código. Confira se este computador está com internet e tente de novo.';
    default:
      return 'O celular e o computador não conseguiram se achar. Confira se os dois estão com internet e tente de novo.';
  }
}

/** The title and text beside the card, for each moment (mockup 279). */
export function stateTexts(state: LinkState): { title: string; body: string } | null {
  switch (state.step) {
    case 'linking':
    case 'confirming':
      return {
        title: 'Ligando ao celular',
        body: 'Deixe o app aberto no celular até terminar. Leva poucos segundos.',
      };
    case 'receiving':
    case 'saving':
      return {
        title: 'Recebendo os seus dados',
        body: 'Direto do celular para este computador, sem passar por servidor nenhum.',
      };
    case 'done':
      return {
        title: 'Pronto',
        body: 'Os seus treinos ficaram guardados neste navegador. Abrindo…',
      };
    case 'failed':
      return { title: 'Não deu para ligar', body: failText(state.reason) };
    default:
      return null;
  }
}
