# Atlas de campanha para PokeMMO

Planejador estático das campanhas de Kanto, Johto, Hoenn, Sinnoh e Unova. React, TypeScript e Vite. A run é salva no IndexedDB do navegador, com importação e exportação em JSON. O site inclui manifesto e serviço de cache para instalação nos navegadores compatíveis.

## Rodar no computador

Use Node.js 22.

```sh
npm ci
npm run data
npm run dev
```

```sh
npm run check
npm test
npm run build
npm run preview
```

## GitHub Pages

Publique esta pasta como a raiz de um repositório público, na branch `main`. Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**. Execute **Atualizar dados e publicar no GitHub Pages** pela aba Actions para a primeira publicação. O link do ambiente `github-pages` aparece na execução do deploy.

O workflow usa runners `ubuntu-latest` padrão. Publica em push na branch `main` e verifica a fonte a cada seis horas. A base validada acompanha o artefato publicado no Pages, sem gerar commits de bot. Se a importação falhar, o site público continua com os dados anteriores. É possível disparar uma nova checagem manualmente na aba Actions.

## Atualização da base

```sh
node scripts/catalog.mjs
```

O script cruza os arquivos `monster.json`, `dex.json` e `moves.json` do PokeMMO Hub com os presentes e lutas revisados em `data/`. Para gerar a base de uma cópia local desses três arquivos, use `node scripts/catalog.mjs CAMINHO`. O manifesto guarda a versão do conteúdo e a data da checagem. O navegador solicita uma base nova apenas se a versão mudar.

As regras de acesso das áreas ficam em `src/planner.ts`. São aproximações conservadoras baseadas na campanha do PokeMMO. Um mapa ausente, uma evolução especial sem acesso confirmado ou um dado incompleto aparece como **A conferir**. O acesso a um setor pode depender de condições adicionais do jogo. A interface informa o método, a rota e o nível conhecido. A opção GTL indica uma alternativa de obtenção e não consulta anúncios.

Os 40 ginásios têm fichas de campanha, com as três versões de Striaton. O Red tem a ficha da primeira luta. Giovanni, Archie, Maxie, Archer, Cyrus, N, Ghetsis, Ho-Oh e Giratina têm predefinições documentadas. As fichas de chefes mostram suas fontes e observações. Ho-Oh e Giratina usam os stats base das formas e não simulam os atributos e efeitos especiais do confronto.

A calculadora estima dano condicionado ao acerto. Usa dano por acerto para golpes múltiplos. Potências variáveis podem ser preenchidas manualmente. Efeitos não modelados devem ser verificados no jogo.

## Fontes

- [PokeMMO Hub, dados do jogo](https://github.com/PokeMMO-Tools/pokemmo-hub/tree/main/src/data/pokemmo)
- [Sprites de batalha Black & White, servidas pela coleção PokéAPI](https://github.com/PokeAPI/sprites)
- [PikaMMO, fichas de campanha](https://www.pikammo.fr/Pokemmo/en/npcs)
- [X-Ray Vision, equipes de chefes no PokeMMO](https://forums.pokemmo.com/index.php?/topic/156532-x-ray-vision-for-pokemmos-gym-leaders-elite-four-members-and-much-more-story-mode-only/)
- [Referência comunitária da tabela de tipos do PokeMMO](https://forums.pokemmo.com/index.php?/topic/160440-pokemmo-damage-calculator/)
- [Guia de progressão no fórum do PokeMMO](https://forums.pokemmo.com/index.php?/topic/76529-storyline-guide-kanto-johto-hoenn-sinnoh-unova-complete-walkthrough-all-items-hidden-items/)
- [Changelog de encontros de 2026](https://forums.pokemmo.com/index.php?/topic/199536-changelog-shiny-wars-2026/)

Ferramenta comunitária sem vínculo com o PokeMMO.
