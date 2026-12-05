# TODO — God of Java: Código da Ira

## Requisitos originais da demo (preservados)

### Menu, apresentação e identidade
- [x] Entregar uma demo 3D jogável no navegador, em terceira pessoa, hack-and-slash, single-player, com câmera de ação e tema épico/paródico sobre Java e os VibeCoders.
- [x] Usar a imagem de menu fornecida como fundo e sobrepor **Jogar** e **Opções**.
- [x] Apresentar o Ceifador de IA como guerreiro forjado em códigos tipados, chamado pelos Deuses do Servidor para enfrentar VibeCoders.
- [x] Avançar por arenas lineares, hordas e chefes.
- [x] Manter menus, textos e interface em português do Brasil.

### Combate, progressão e encontros
- [x] Ataque leve por clique rápido e pesado por clique longo/segurado, com combos, multiplicador e pontuação visual.
- [x] Esquiva rápida com breve invulnerabilidade; fúria se enche ao bater/receber golpes e, ativada, aumenta dano e velocidade.
- [x] Gastar XP numa árvore de habilidades com **Fúria do Garbage Collector** e **NullPointerException Blade**.
- [x] Baús destrutíveis/interativos que concedem vida, XP ou fúria.
- [x] VibeCoders em bandos, prompt temático, tropeço e finalização contextual/QTE visual.
- [x] Dodoi, o Gigante: golpe lento em área e erro de compilação telegrafado.
- [x] Silvio Santos: cartas, aviõezinhos de dinheiro corrompido e falas em texto.
- [x] Pietro, O Criador do Jogo: quebra da quarta parede; o cursor passa a atacar o Ceifador de IA enquanto a IA controla o herói.

### Arquitetura e estado da versão
- [x] Separar `PlayerController`, `CombatSystem`, `BossAIPietro`, `UIManager`, IA, arena, baús e progressão em módulos TypeScript.
- [x] Documentar inputs e ligação dos estados de animação no código/README.
- [x] Preservar Three.js, Tweak de Preview e jogo local, sem multiplayer nem progresso em servidor.

## Melhorias pedidas — implementadas nesta iteração

- [x] Converter WASD/analógico para movimento relativo ao forward da câmera e girar o root lógico do ator; assim corpo, rig e espada seguem a direção movimentada, não apenas a arma.
- [x] Substituir a resposta rígida por perseguição amortecida, ajuste de enquadramento e foco compartilhado entre protagonista e chefe.
- [x] Refazer o corredor simples como rota de ruínas: lajes de basalto, colunas quebradas, arcos, entulho, runas, poças, tochas e silhueta monumental ao fundo.
- [x] Adicionar chuva em pool de linhas, névoa e relâmpagos usando geometria/luzes de baixo custo, sem depender de assets extras.
- [x] Criar quatro ataques leves com nomes, potência, arco, alcance e empurrão diferentes; manter pesado carregável, recuperação e feedback de combo.
- [x] Separar VibeCoders em agressor, tático de projéteis e build resistente; adicionar mais perseguição, telegráficos e pressão.
- [x] Dar fases de combate próprias a Dodoi e Silvio, incluindo variação/dupla ameaça de projéteis de Silvio.
- [x] Ampliar habilidades para ramos Lâmina/Fúria/Defesa, seis nós, custos, pré-requisitos e efeitos conectados ao combate.
- [x] Reescrever sinopse, resultado da demo e README em torno de Jefferson Riper, James Gosling, C++/C, experimento empresarial, morte pelo cursor, Inferno, Chá de Java e campanha futura.
- [x] Deixar explícito no texto e na documentação que Inferno, Chá de Java, líderes corporativos e confronto final com C são arco planejado, não fases jogáveis.
- [x] Registrar pesquisa comparativa de God of War (PS2, 2005) e recomendações no relatório [Referências de design](research/god-of-war-original-2005.md).
- [x] Validar a iteração com typecheck/build de produção, suíte unitária e smoke de navegador. O smoke verificou menu, arena, QTE/XP/habilidade, cursor final e layout móvel.
- [x] Reabrir o servidor Vite em `http://localhost:3000/`; resposta HTTP 200 confirmada.

## Roadmap detalhado — prioridade P0: controle, câmera e leitura

- [x] Orientação corporal conforme vetor de movimento, incluindo strafe, através do root de personagem.
- [x] Movimento no plano relativo à câmera e perseguição suavizada sem pointer-lock.
- [x] Composição que considera alvo/chefe para mantê-los no quadro.
- [ ] Testar visualmente cada direção (W/A/S/D), esquiva e ataque no rig carregado; adicionar teste automatizado da rotação final do root, não apenas do cálculo do vetor.
- [ ] Implementar teste de câmera contra paredes/colunas com raycast, evitando atravessar arquitetura ou ocultar personagem/alvo.
- [ ] Permitir pequena recentralização e assistência de mira em combate sem tirar o cursor livre necessário à luta final.
- [ ] Fazer a distância/FOV responder de forma controlada ao tamanho do grupo, ao chefe e a breakpoints mobile; não afastar demais o herói.
- [ ] Definir um orçamento mínimo de enquadramento: silhueta do herói, chefe, telegráfico e rota de esquiva precisam continuar visíveis.
- [ ] Criar ajuste de velocidade de câmera e reduzir balanço/zoom para acessibilidade e enjoo de movimento.
- [ ] Testar orientação, enquadramento e overlays em 16:9, 16:10, 4:3, retrato móvel e janela redimensionada.

## Roadmap detalhado — prioridade P1: espaço, chuva e apresentação de nível

- [x] Aproximar paleta e forma da referência fornecida: ruínas cinza-esverdeadas, silhuetas grandes, pedra, tempestade e combate central.
- [x] Dar profundidade à arena com pátios, colunas, arcos, ruínas e pano de fundo, mantendo espaço de luta desobstruído.
- [x] Implementar chuva, névoa, poças e lampejos de relâmpago sem multiplicar luzes individuais por partícula.
- [ ] Dividir o corredor em zonas com identidades visuais e marcos de progressão, em vez de repetir uma só linguagem por toda a demo.
- [ ] Criar uma entrada legível e uma saída/portão para cada encontro, com transição curta entre horda, Dodoi, Silvio e Pietro.
- [ ] Acrescentar um caminho opcional e recompensa escondida em pelo menos uma arena, sem esconder telegráficos ou baús críticos.
- [ ] Planejar quebra-cabeças ambientais curtos de alavanca/ponte/estátua que usem espaços de travessia, não a arena inteira como combate repetido.
- [ ] Dar assinatura espacial a cada chefe: espaço, luz e obstáculo próprios para Dodoi, Silvio e a prova de cursor de Pietro.
- [ ] Adicionar sinais de escala — ruína no horizonte, estátua parcialmente caída, portões gigantes — sem sacrificar leitura/tempo de frame.
- [ ] Polir chuva com resposta discreta de impacto no chão e distância, mantendo número de partículas e custo limitados.
- [ ] Afinar neblina e luz para evitar cenas escuras demais, silhuetas perdidas, brilho estourado ou relâmpago confundido com dano.
- [ ] Verificar colisões do jogador, inimigos, baús e câmera com bordas da arena; as restrições de movimento atuais não substituem teste de parede.

## Roadmap detalhado — prioridade P1: combate que recompensa domínio

- [x] Diferenciar quatro ataques leves por arco, distância, força e empurrão; variar velocidade de reprodução da animação disponível.
- [x] Distinguir ataques pesados pelo tempo de carga e ligar NullPointerException Blade a dano/finisher funcional.
- [x] Conectar reação e deslocamento de inimigos a golpes comuns, preservando resistência maior dos chefes.
- [x] Ligar janela de contra-ataque à esquiva e a habilidade defensiva comprável.
- [ ] Acrescentar buffer de input e janelas de continuação explícitas para que combos fluam mesmo com variação pequena de latência.
- [ ] Definir ataques que possam cancelar em esquiva/defesa e proibir cancelamentos que tornem dano/iframes involuntários.
- [ ] Adicionar guarda manual legível e decidir se haverá defesa perfeita/parry; explicar o input em mouse, teclado, gamepad e toque.
- [ ] Dar ao jogador leve assistência para virar para o alvo em ataque, sem desrespeitar a orientação de movimento pedida.
- [ ] Avaliar travamento suave de alvo, troca de alvo e ataques em arco para grupos; nunca fazer a interface decidir o dano.
- [ ] Variar golpes pesados por limiar de carga com trade-off real entre tempo, alcance, dano e abertura a retaliação.
- [ ] Criar hit-stop curto e configurável, impacto, som e reação sincronizados na mesma janela do acerto.
- [ ] Separar no tuning os números de dano base, multiplicador de combo, armadura/resistência, empurrão, stagger e pontuação.
- [ ] Instrumentar e testar ataque que atinge múltiplos inimigos, baú próximo, chefe resistente e alvo fora do arco.
- [ ] Verificar que cada golpe acerta cada alvo no máximo uma vez por janela e que combo/XP só sobem com resultado legítimo.
- [ ] Garantir que o peso do combo venha de decisão e timing, não só de alternar botões aleatoriamente.
- [ ] Dar escolha entre ataque direto, gasto de fúria e QTE quando o alvo estiver vulnerável, com sinais coerentes e saída acessível.

## Roadmap detalhado — prioridade P1: IA, desafio e chefes

- [x] Introduzir três funções de horda: agressor de curto alcance, tático com projétil e bulwark mais resistente.
- [x] Manter sinais visuais/textuais antes de golpes importantes e fazer o inimigo comum perseguir o jogador.
- [x] Aumentar pressão nas fases finais de Dodoi e Silvio e dar variação à segunda fase.
- [ ] Controlar um orçamento de ataques simultâneos para várias IAs não acertarem todas no mesmo instante.
- [ ] Fazer táticos reposicionarem sem fugir para fora da arena e tornar prompts/projéteis visíveis sobre o cenário escuro.
- [ ] Variar forma, intervalo e recuperação das ondas em vez de aumentar dificuldade apenas por HP/dano.
- [ ] Testar dificuldade em grupos pequenos/médios e com jogadores de teclado, gamepad e toque; calibrar janelas de reação com telegráfico.
- [ ] Dar a Dodoi recuperação punível depois do AoE, impacto de passos e leitura da área de risco antes da pancada.
- [ ] Fazer Silvio alternar carta, avião, avanço e recuo para que os padrões não se confundam nem se sobreponham de modo injusto.
- [ ] Dar a Pietro entrada, fases e ápice narrativo legíveis; quando o controle muda, explicar rapidamente objetivo e risco do cursor.
- [ ] Fazer cada chefe resistir a stagger de forma previsível; evitar loop de stun e também imunidade visual sem explicação.
- [ ] Criar introdução/vitória curta para cada chefe com recuperação correta de controle e HUD.
- [ ] Criar arena dedicada e escopo de combate para cada chefe antes de acrescentar novos inimigos.
- [ ] Definir dificuldade normal/desafiadora por comportamento, telegráficos e economia, não por inflar números isolados.

## Roadmap detalhado — prioridade P1: árvore, recompensas e repetição

- [x] Separar as habilidades em Lâmina, Fúria e Defesa com seis nós e pré-requisitos visíveis.
- [x] Fazer custos e efeitos serem aplicados ao sistema de combate, incluindo extensão de combo, JIT, redução de dano e contra-ataque.
- [x] Preservar Fúria do Garbage Collector e NullPointerException Blade como nomes e movimentos disponíveis.
- [ ] Testar XP previsto por arena contra preço/caminhos; garantir que escolhas importantes sejam possíveis antes do fim sem XP infinito.
- [ ] Mostrar bloqueio, requisito, custo restante, efeito e input de cada nó com estado acessível na árvore.
- [ ] Criar caminho recomendado para iniciante e especializações opcionais sem tornar qualquer branch inútil.
- [ ] Avaliar reembolso/reinício da árvore ou checkpoint de compra antes do chefe, com confirmação não destrutiva.
- [ ] Diferenciar baús comuns e prêmio de exploração por cor/forma/texto, sem depender só da cor.
- [ ] Garantir que cada tipo de baú dê feedback audiovisual, recompensa declarada e atualização imediata de HUD.
- [ ] Não conceder XP/fúria duplicada por inimigo derrotado, baú repetido ou sessão de smoke.
- [ ] Adicionar segredos/recompensas de replay quando houver uma rota alternativa real.
- [ ] Equilibrar fúria para que gastar GC concorra com guardar a barra para a Rage completa.

## Roadmap detalhado — prioridade P1: narrativa e homenagem

- [x] Identificar Jefferson Riper como Ceifador de IA e God of Java, irmão de James Gosling, filho do Deus do C++, e declarar a homenagem ao professor Jefferson Riper.
- [x] Introduzir o Java como fonte de poder, Python e C como deuses e a revolta contra a “bostificação” de código por VibeCoders.
- [x] Relacionar a aliança de C com Microsoft, Google, OpenAI e Nvidia ao experimento de IA revelado na fase de cursor.
- [x] Marcar a morte de Jefferson como fim do prólogo e início da descida, não como fim da saga.
- [x] Apresentar no resumo do menu o Inferno, deuses mortos, Chá de Java de uso único, retorno a uma Terra dominada por IA e futuro confronto com C.
- [ ] Escrever e integrar cenas jogáveis do Inferno e encontro com os deuses mortos; no momento, isso aparece como sinopse futura.
- [ ] Mostrar os codadores lendários e explicar a escolha de Jefferson e o custo de uma única ressurreição pelo Chá de Java.
- [ ] Criar capítulos de retorno à Terra devastada e estabelecer objetivo/jornada antes da campanha empresarial.
- [ ] Definir líderes-personagens originais para Microsoft, Google, OpenAI e Nvidia antes de construir suas boss fights.
- [ ] Planejar e produzir os quatro confrontos empresariais como fases distintas, só depois de desenhar os respectivos padrões/arenas.
- [ ] Construir o final jogável contra o Deus C e encerrar com a encarada pai–filho conforme a intenção do autor.
- [ ] Semear pistas da traição de C no prólogo e rever texto/QTE/cutscene para a revelação não parecer retcon.
- [ ] Fazer revisão editorial em pt-BR de diálogos, nomes, resumos e subtítulos; preservar humor dos VibeCoders sem ridicularizar a homenagem.
- [ ] Acrescentar uma tela final/creditagem que reconheça claramente Jefferson Riper e o objetivo de homenagear o professor.

## Roadmap detalhado — prioridade P2: áudio, acessibilidade e polimento

- [ ] Acrescentar trilha própria em camadas para exploração, hordas, cada chefe e quebra da quarta parede.
- [ ] Adicionar confirmação sonora distinta para leve, pesado, defesa perfeita, dano recebido, quebra de baú e QTE.
- [ ] Gravar/adicionar vozes originais às falas clássicas atribuídas a Silvio somente com voz autorizada; manter sempre alternativa textual.
- [ ] Oferecer volume de música/efeitos em jogo e confirmar que as opções persistem sem salvar o progresso de campanha.
- [ ] Adicionar legendas ajustáveis, tamanho de interface, alto contraste, forma/ícone junto a sinais codificados por cor e botão de remapeamento.
- [ ] Permitir reduzir tremor, flashes de relâmpago e efeitos de tela na quarta parede.
- [ ] Testar teclado/mouse, gamepad, toque e foco por teclado; corrigir ações não disponíveis em cada dispositivo.
- [ ] Usar pool/dispose para projéteis, VFX e inimigos; controlar draw calls e trabalho de partículas em mobile.
- [ ] Testar WebGL em pelo menos uma viewport desktop e uma móvel; observar FPS/carga, não apenas se o jogo abre.
- [ ] Exibir progresso/carregamento honesto e Retry se modelo de personagem falhar.
- [ ] Expandir testes unitários para rotação física, dano, colisão de projétil, ataque em grupo, reset e recompensas.
- [ ] Manter smoke cobrindo menu, options, arena, combo/QTE, árvore, toque, chefe e quebra da quarta parede.
- [x] Nesta iteração: TypeScript e build passaram; testes unitários passaram; smoke reportou `movimento 1.0 m, QTE/XP/skill OK, fase final 150 → 112 HP`; servidor Preview respondeu HTTP 200.
- [ ] Capturar e revisar screenshots finais da arena após cada mudança visual relevante.
- [ ] Salvar a próxima versão no checkpoint canônico e confirmar seu recibo; não publicar o jogo sem solicitação explícita.

## Princípios comparativos usados

- [x] Estudar o God of War original de 2005 como referência de princípios: ataques encadeáveis e decisões de recurso [1][2], câmera ajustada por área e legibilidade [1][4], diversidade de inimigos/chefes [2], progressão com escolhas [1][3] e revelação gradual do protagonista [2][6].
- [x] Registrar fontes, distinguir evidência de recomendação e explicar limites de transferência no relatório [Referências de design](research/god-of-war-original-2005.md).
- [ ] Fazer playtest iterativo das próximas prioridades; os princípios comparativos não substituem medição real da demo nem autorizam copiar conteúdo do original.

> Os itens marcados como futuros são decisões de produção; não devem ser apresentados como conteúdo já jogável. O resumo integral da história e as fases além do prólogo ficam registrados como planejamento de campanha.
