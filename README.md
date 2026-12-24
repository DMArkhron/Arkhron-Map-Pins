# Arkhron — Map Pins 0.3.4

[Português (Brasil)](README.md) · [English](README-EN.md) · [Español](README-ES.md) · [Русский](README-RU.md) · [Deutsch](README-DE.md) · [Français](README-FR.md) · [Italiano](README-IT.md)

English is the default interface language for new users. Existing language preferences are preserved.

Atlas interativo para Foundry VTT V13 estável (13.341+) e V14, independente de sistema e integrado ao Arkhron Hub.

## Instalação

Na tela de instalação de módulos do Foundry, cole o manifest:

```
https://raw.githubusercontent.com/DMArkhron/Arkhron-Map-Pins/main/module.json
```

Alternativamente, baixe o [ZIP da versão 0.3.4](https://github.com/DMArkhron/Arkhron-Map-Pins/releases/download/v0.3.4/arkhron-map-pins-v0.3.4.zip) e extraia o conteúdo em `Data/modules/arkhron-map-pins`, com `module.json` diretamente nessa pasta. Instale e habilite também o [Arkhron Hub](https://github.com/DMArkhron/Arkhron-Hub) 0.6.0 ou superior (dependência obrigatória).

## Uso

- Na aba **Arkhron Hub** (dragão), clique no ícone de Map Pins para abrir o Atlas. Atalho: Alt+M. A interação direta com os marcos no mapa permanece na camada Tiles.
- Os marcos permanecem visíveis em todas as camadas, mas só recebem cliques na camada de Tiles pelo mestre. Jogadores consultam os locais pelo Atlas. Na camada Tokens, os cliques passam integralmente para o canvas.
- Mestre: clique em **Novo ponto**, escolha a posição no mapa, preencha nome, categoria, cor, tamanho, descrição e imagem opcional.
- O editor possui prévia ao vivo, seleção visual de categoria, ícones SVG nativos de `CONFIG.JournalEntry.noteIcons`, paleta de cores, tamanho por slider e seletor de imagem. Pins existentes adotam automaticamente os ícones correspondentes.
- Marque **Publicar para os jogadores** para exibir o ponto a qualquer jogador da cena. Não há necessidade de criar diário.
- Clique em um ponto para visualizar as informações. Como mestre, use os botões Editar, Mover e Excluir; também disponíveis no editor e no Atlas. Shift + clique inicia o reposicionamento diretamente.
- Para mover, clique no novo local no mapa. Esc cancela sem alterar o marcador. A exclusão solicita confirmação.
- Ao criar ou mover, selecione **Centro da grade** (quadrada ou hexagonal) ou **Livre** na barra de posicionamento. Uma mira mostra o destino antes de clicar. A preferência também pode ser alterada no Atlas e nas configurações do módulo. Cenas sem grade usam posicionamento livre.
- Os marcadores são objetos PIXI anexados ao palco nativo do Foundry, compartilhando a transformação da cena; o zoom ajusta somente a escala visual.
- Use o Atlas para buscar, localizar, mover, editar, publicar/ocultar e excluir marcadores.
- A lista pode ser filtrada por categoria e visibilidade; o cabeçalho mostra contadores de locais.
- Os jogadores podem abrir o Atlas e consultar locais publicados. Cada cliente pode alternar a exibição dos pins e nomes.

Marcadores ficam visualmente independentes das ferramentas de Notas/Diário e dos tokens. São por cena, mantêm tamanho de leitura durante o zoom e ficam acima da névoa de guerra. Use rascunhos para locais ainda não descobertos. Dados publicados são salvos na cena; rascunhos são salvos apenas no navegador do mestre, não sincronizados entre máquinas ou mestres. Ocultar um local já publicado não apaga informações que jogadores já tenham visto.

## Validação

Testes unitários: `npm test`. A interface precisa ser validada no Foundry em execução. Teste primeiro no Sandbox.

## Idioma / Language

Em Configurações do jogo → Configurar módulos, escolha o idioma individual deste módulo: Português (Brasil), English, Español, Русский, Deutsch, Français ou Italiano. Recarregue o mundo quando solicitado. Nomes e conteúdo criados pelo mestre são preservados.

## Licença

[Licença Arkhron de uso e distribuição gratuita v1.0](LICENSE.md)

Uso em mesas pagas e comissionadas é permitido. A venda de cópias e a cobrança pelo acesso ao módulo ou sistema exigem autorização. Os termos se aplicam aos materiais autorais de DM Arkhron. As licenças de terceiros e os termos das versões já distribuídas continuam aplicáveis.

[Português (Brasil)](LICENSE.md) · [English](LICENSES/Arkhron.en.md) · [Español](LICENSES/Arkhron.es.md) · [Русский](LICENSES/Arkhron.ru.md) · [Deutsch](LICENSES/Arkhron.de.md) · [Français](LICENSES/Arkhron.fr.md) · [Italiano](LICENSES/Arkhron.it.md)
