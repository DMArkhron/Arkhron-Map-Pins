# 📍 Arkhron — Map Pins — Foundry VTT

Marque locais no mapa e organize descobertas em um atlas interativo por cena.

## ✨ Por que usar?

Transforme a exploração em um mapa consultável durante a sessão e controle quais locais o grupo pode ver.

## 🎯 Principais recursos

- 📍 **Marcadores personalizáveis** — Defina nome, categoria, cor, tamanho, descrição e imagem.
- 🧲 **Posicionamento** — Use o centro da grade quadrada ou hexagonal, ou posicione livremente.
- 🗺️ **Atlas** — Busque e filtre marcadores, localize no mapa e edite pontos pela mesma janela.
- 👁️ **Publicação** — Revele pontos aos jogadores quando os descobrirem. Rascunhos ficam no navegador do mestre.

## ⚙️ Compatibilidade

| Requisito | Versão |
| --- | --- |
| Foundry VTT | 14 |
| Arkhron — Map Pins | 0.3.2 |
| [Arkhron Hub](https://github.com/DMArkhron/Arkhron-Hub) | 0.6.0 ou superior |

## 📦 Instalação

1. Na tela inicial do Foundry, abra **Módulos Adicionais → Instalar Módulo**.
2. Cole o endereço abaixo no campo **Manifest URL**.
3. Clique em **Instalar** e aguarde o download.
4. Abra o mundo e ative o **Arkhron Hub** e o **Arkhron — Map Pins** em **Gerenciar Módulos**.

```text
https://raw.githubusercontent.com/DMArkhron/Arkhron-Map-Pins/main/module.json
```

### Instalação manual

1. Baixe o [ZIP da versão 0.3.2](https://raw.githubusercontent.com/DMArkhron/Arkhron-Map-Pins/main/dist/arkhron-map-pins-v0.3.2.zip).
2. Com o Foundry fechado, extraia o conteúdo para `Data/modules/arkhron-map-pins`.
3. Confira se o manifesto está em `Data/modules/arkhron-map-pins/module.json`.
4. Abra o Foundry e ative o módulo no mundo.

## 🎮 Primeiros passos

- Abra o Atlas no ícone do dragão ou com **Alt+M**.
- Como mestre, clique em **Novo ponto** e escolha onde ele aparece na cena.
- Use **Publicar para os jogadores** para disponibilizar o ponto. Na cena, a interação direta do mestre acontece na camada Tiles.

Os pontos publicados ficam gravados na cena. Rascunhos locais não são sincronizados entre clientes. Testes: `node --test tests/model.test.mjs`.

## 🔄 Atualizações

Use **Atualizar** em **Módulos Adicionais** na tela inicial do Foundry. Confira a compatibilidade do manifesto e consulte as [releases](https://github.com/DMArkhron/Arkhron-Map-Pins/releases) quando houver notas da versão.

## 🐛 Problemas e sugestões

Abra uma [**Issue**](https://github.com/DMArkhron/Arkhron-Map-Pins/issues) e inclua, quando possível:

- As versões do Foundry, do sistema de jogo e do módulo.
- Os passos para reproduzir o problema.
- Uma captura de tela ou mensagem relevante.
- Os outros módulos ativos no mundo.

## 👤 Créditos

**Desenvolvido por DM Arkhron** como módulo independente para o Foundry VTT.
