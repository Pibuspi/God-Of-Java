# God of Java: Código da Ira

Demo 3D jogável de ação hack-and-slash em terceira pessoa, feita em Three.js e TypeScript. Jefferson Riper — o Ceifador de IA, God of Java e irmão de James Gosling — atravessa ruínas sob chuva, enfrenta VibeCoders, Dodoi, o Gigante, Silvio Santos e a prova de cursor de Pietro.

## História canônica e escopo

Jefferson e James Gosling são filhos do Deus do C++ e criadores do Java, poder ilimitado. Python, C — o Pai de Todos — e os demais deuses se revoltam contra a “bostificação” do código por IA e partem para regiões diferentes para caçar VibeCoders e seus líderes. O experimento de C, aliado a Microsoft, Google, OpenAI e Nvidia, culmina na morte de Jefferson pela mão do jogador que passa a controlar o cursor: C declara que a IA superou os codadores raiz.

No arco seguinte, Jefferson encontra os deuses mortos no Inferno, conhece o plano de seu pai e procura os codadores lendários. Eles revelam o Chá de Java, essência que só pode ressuscitar uma pessoa; os deuses escolhem Jefferson. De volta a uma Terra devastada e dominada pela IA, ele enfrentará os líderes das quatro empresas antes de encarar o Deus do C. A demo implementa o prólogo e apresenta esse arco futuro na sinopse; o Inferno, a ressurreição, os chefes corporativos e o confronto final ainda não são fases jogáveis.

## Executar e validar

```bash
pnpm install
PORT=3000 HOST=0.0.0.0 pnpm dev  # Preview de desenvolvimento
pnpm typecheck                  # TypeScript
pnpm test                       # regras de combate, input, progressão e outros módulos
pnpm build                      # build Web + assets e metadados de sharing
pnpm smoke                      # browser headless; executar depois do build
```

O jogo é local e individual. O progresso de XP e habilidades reinicia ao começar outra tentativa; volume e qualidade gráfica ficam no save local do navegador. Não há multiplayer nem persistência online.

## Controles

| Ação | Teclado/mouse | Gamepad | Toque |
| --- | --- | --- | --- |
| Mover | `WASD` ou setas | Analógico esquerdo / direcional | Analógico virtual esquerdo |
| Pular / correr | `Espaço` / `Ctrl` | `A` / `LB` | Botão virtual não necessário para atravessar o corredor |
| Ataque leve | Clique esquerdo rápido / `J` | `X` | **Golpe** |
| Ataque pesado | Segure o clique esquerdo por 0,42 s, clique direito ou `K` | `RT` | **Pesado** |
| Esquiva | `Shift` | `RB` | **Esquiva** |
| Baú / finalização | `E` / `F` no prompt QTE | `Y` / `B` | **Baú**; a finalização QTE usa teclado quando solicitada |
| Fúria do Garbage Collector | `Q` depois de desbloquear | Clique no analógico esquerdo | **GC** |
| Fúria do Servidor | `R` com a barra cheia; também ativa automaticamente | `LT` | **Fúria** |
| Abrir habilidades / pausar | `Tab` / `Esc` ou `P` | `View` / `Start` | — |
| Chefe final | Mova o cursor para desviar e clique no Ceifador para atacar | — | Toque no herói para mirar/atacar |

A mira não usa pointer lock: o cursor continua livre para a fase final.

## Progressão e encontros

- **Combos:** quatro cortes leves têm arcos, alcance, empurrão e nomes diferentes; recuperação controla a cadência. Golpes pesados variam pelo tempo de carga. O multiplicador cresce ao encadear ataques.
- **Esquiva:** roll curto com invulnerabilidade temporária e intervalo de recarga.
- **Árvore de habilidades:** três ramos — Lâmina, Fúria e Defesa — conectam seis nós com custo e pré-requisitos. Incluem **Fúria do Garbage Collector**, **NullPointerException Blade**, extensão de combo, bônus JIT, redução de dano e contra-ataque após esquiva.
- **Fúria do Servidor:** golpes desferidos e recebidos enchem a barra. Cheia, aumenta dano e velocidade por tempo limitado.
- **Baús:** podem ser abertos perto do jogador ou quebrados pelos golpes; entregam vida, XP ou orbes de fúria.
- **Hordas:** agressores, táticos de projéteis prompt e builds pesadas misturam aproximação e ataques à distância; VibeCoders cambaleiam e abrem uma janela de QTE de finalização.
- **Chefes:** Dodoi prepara pancadas em área e acelera numa segunda fase; Silvio alterna cartas e aviõezinhos, lança padrões duplos na segunda fase e fala em texto.
- **Pietro:** a interface sofre uma falha visual, a IA assume o Ceifador e o cursor se torna a arma do jogador. Clique no herói para reduzir sua vida e evite os golpes dele para preservar a integridade do cursor.

## Arquitetura do jogo

| Módulo | Responsabilidade |
| --- | --- |
| `src/main.ts` | Boot em camadas, carregamento inicial, Audio, Input, loop, Tweak e callbacks da UI. |
| `src/engine/input.ts` | Converte teclado, mouse, gamepad e toque em ações nomeadas; controla o clique/segurado e mantém o cursor livre para Pietro. |
| `src/game/game.ts` | Orquestra tentativa, encontros lineares, progresso, pontos de controle, recompensas, pausa e quebra da quarta parede. |
| `src/game/PlayerController.ts` | Movimento, estados de animação do Ceifador, vida, pulo, esquiva/iframes, velocidade da fúria e arma presa à mão. |
| `src/game/CombatSystem.ts` | Cadeias leves, ataques pesados carregáveis, recuperação, alcance/arcos, multiplicador, pontuação, fúria e dano a baús. |
| `src/game/EnemyController.ts` | Papéis da horda, IA, projéteis de prompt/cartas/aviõezinhos, tropeço/QTE, fases e telegráficos dos chefes. |
| `src/game/BossAIPietro.ts` | Controla o herói por IA, calcula janelas de ataque e traduz cliques do cursor em dano e risco. |
| `src/game/ChestSystem.ts` | Baús destrutíveis/interativos e recompensas de vida, XP e fúria. |
| `src/game/SkillTree.ts` | XP da tentativa, três ramos, pré-requisitos e efeitos de seis habilidades. |
| `src/game/ActorVisual.ts` | Clonagem segura de GLTF rigado, escala, root-motion in-place, transições de animação e sockets de equipamento. |
| `src/game/Arena.ts` | Ruínas modulares, chuva limitada por pool, relâmpagos, fog, luzes, portões e câmera de perseguição amortecida que enquadra chefes. |
| `src/ui/UIManager.ts` | Menus acessíveis, opções, HUD, combo, QTE, árvore de habilidades, resultados e modo visual quebrado. |
| `src/ui/touch.ts`, `src/styles/main.css` | Controles móveis e apresentação responsiva em português. |
| `src/game/config.ts`, `src/game/tuning.ts` | Parâmetros de gameplay e integração do Preview Tweak preservada. |

Os estados de animação (`idle`, `walk`/`run`, `attack`, `heavy`, `dodge`, `hurt`, `stumble` e `defeat`) são escolhidos pelos controllers e tocados por `ActorVisual` em `THREE.AnimationMixer`. Movimento físico permanece no root lógico; o root motion importado é neutralizado para que o clip não desloque o collider. A arma do Ceifador usa o osso `R_Hand` quando disponível. Ataques são resolvidos no passo fixo do `GameLoop`; a UI só recebe snapshots e não altera colisões ou dano.

## Assets e sharing

A arte recebida é usada como fundo do menu; o favicon e a capa OG ficam em `assets/share/`. Os GLBs animados dos quatro personagens e as imagens de runtime usam URLs estáveis registradas em `assets.lock.json` nos builds. No Preview Vite local, os bytes restaurados são servidos por caminhos locais do projeto, pois o proxy `/manus-storage` só existe nos previews/builds gerenciados.

Para registrar alterações de mídia no Storage do projeto, use o runtime Three.js atual (`$GAME_RUNTIME`) e o procedimento oficial `sync-assets.mjs` / `save-threejs.mjs`. Não copie os GLBs gerenciados para `public/`: isso duplicaria vários megabytes no bundle. O build usa o script de sharing preparado para incluir favicon e metadados sociais no `dist/`.

## Preview Tweak

`src/game/tuning.ts` e `src/game/config.ts` continuam sendo o único gerenciador dos parâmetros de gameplay. A bridge do Tweak só é registrada no Vite de desenvolvimento; não adicionar um segundo painel ou persistir ajustes de Preview no save. Mantêm-se também os limites de elegibilidade do starter para pontuação/execuções ajustadas.
