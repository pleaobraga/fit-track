import type { SendFailure } from './sender';

/** A QR that is not the site's (or a link with a bad room id). */
export type ConnectFailure = SendFailure | 'link';

/** What "Não deu para ligar" says under its title (mockup 280 Tela 5; the others are proposals). */
export function failureText(reason: ConnectFailure): string {
  switch (reason) {
    case 'no-channel':
      return 'O celular e o computador não conseguiram se achar. Confira se os dois estão com internet e tente de novo.';
    case 'closed':
      return 'A ligação caiu no meio. Confira se os dois estão com internet e tente de novo.';
    case 'network':
      return 'O site fit-track.pleaobraga.com não respondeu. Confira a internet do celular e tente de novo.';
    case 'expired':
      return 'Este QR já foi usado ou passou de 10 minutos. Leia o QR que está agora na tela do computador.';
    case 'refused':
      return 'O computador não aceitou os dados. Recarregue a página no computador e tente de novo.';
    case 'timeout':
      return 'O computador parou de responder. Confira a página no computador e tente de novo.';
    case 'copy':
      return 'Não deu para copiar os dados deste celular. Tente de novo; se continuar, copie o log.';
    case 'link':
      return 'Este QR não é do fit-track. Leia o QR que aparece em fit-track.pleaobraga.com.';
  }
}

/** "1,4 de 2,3 MB" (mockup 280 Tela 3). */
export function progressText(sent: number, size: number): string {
  const mb = (bytes: number) =>
    (bytes / (1024 * 1024)).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  return `${mb(sent)} de ${mb(size)} MB`;
}
