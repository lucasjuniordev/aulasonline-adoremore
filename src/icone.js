// Ícones do /icones.svg (traço da Lucide, que combina com a Chillax). ico('voltar') na linha do texto;
// ico('trofeu', 'ico--cheio') preenchido. Sempre decorativo: o texto do lado (ou o aria-label do botão) diz o que é.
export const ico = (id, classe = 'ico--txt') => `<svg class="ico ${classe}" aria-hidden="true"><use href="/icones.svg#${id}"/></svg>`;
