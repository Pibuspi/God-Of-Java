# Referências de design: God of War (PS2, 2005)

## Combate, combos e clareza

David Jaffe descreveu o combate como duas escalas de decisão. No momento, o jogador escolhe entre combate direto, magia ou finalização contextual; em sequência, combina movimentos e pode inserir magia dentro de uma cadeia. A entrevista também explicita que o projeto foi concebido, em geral, para enfrentar vários inimigos e não para funcionar como duelo tradicional. Essas eram intenções de desenvolvimento, não garantias de que cada encontro entregue o mesmo resultado. [1]

A análise contemporânea da GameSpot observa que o primeiro jogo oferece combos acessíveis, várias categorias de inimigo, bloqueio importante contra grupos, sinais contextuais de finalização e poucos chefes principais, cada qual com exigências próprias de ataque e movimentação. O texto também ressalta que os ataques eram prazerosos apesar de a cadeia não ser particularmente profunda. [2]

**Aplicação ao God of Java:** a nova cadeia de quatro golpes leves, o pesado carregado, o empurrão e as três funções de inimigo são uma primeira camada adequada. A próxima melhoria não deve ser apenas “mais dano”: criar buffer/cancelamento de entrada, uma defesa ativa, orientação para o alvo ao iniciar ataques e um orçamento de atacantes ativos por jogador. A leitura visual precisa unir aviso, reação/stagger e dano ao mesmo instante. A comparação sustenta variedade e legibilidade como metas, mas não especifica o melhor valor de esquiva, latência, stamina ou arquitetura para um jogo WebGL; esses detalhes exigem teste próprio no navegador.

## Câmera e composição do mapa

A entrevista da IGN diz que as câmeras eram montadas por sala ou área e tratadas caso a caso; após a demonstração da E3, a equipe usou testes e feedback para localizar e corrigir áreas problemáticas. Jaffe explica que limitar o controle de câmera era uma escolha para preservar ação rápida e reduzir o número de coisas que o jogador precisava administrar. [1]

Uma retrospectiva de design detalha como enquadramentos de salas de combate procuravam tornar inimigos e ameaças perceptíveis, enquanto corredores acompanhavam a travessia. Seu exemplo do Templo do Oráculo no jogo de 2005 mostra que a câmera revelava a área em etapas; descobrir plataformas e baús depois de subir e voltar recompensava observação. A análise também argumenta que planos abertos reforçavam a escala de deuses e monstros. Como é uma leitura retrospectiva, isso é interpretação de design, não documentação interna da implementação. [4]

Em 2021, Kotaku reportou a partir de uma explicação de Jaffe que a equipe considerou uma versão em primeira pessoa por cerca de quatro meses, mas abandonou a ideia porque dificultava a emoção, a caracterização e o acompanhamento do herói. O relato também menciona uma solução de silhueta visual para ajudar o jogador a não perder o protagonista entre inimigos. É evidência sobre um protótipo, não sobre o funcionamento exato da câmera final. [5]

**Aplicação ao God of Java:** a câmera suavizada e relativa à direção do herói corrige a sensação “tanque” sem tentar copiar a câmera fixa do original. Em seguida, tratar cada trecho por função: arenas com enquadramento que mostre ameaças, corredores de conexão com referências distantes e uma câmera de apresentação curta para bosses. Somar raycast de prevenção de parede/oclusão e testes em telas estreitas. A referência enviada já orienta a paleta de ruínas cinza-esverdeadas, tempestade e silhueta central; o cursor do jogador deve continuar livre para a quarta parede.

## Progressão, recursos e habilidades

Jaffe descreveu armas e magias aprimoráveis em etapas, com escolhas sobre onde aplicar orbes e com habilidades novas, em vez de apenas aumentos numéricos. [1] O manual original documenta medidores distintos de vida, magia e melhoria, fontes diferentes de orbes e a Rage of the Gods, que se enche durante a luta e altera os combos quando ativada. É um manual digitalizado arquivado, portanto seu OCR pode conter imperfeições; as descrições legíveis de medidores e comandos são mais fortes que qualquer detalhe ilegível da cópia. [3]

A análise da GameSpot relata que orbes vermelhos desbloqueiam combos e melhorias; também observa que poderes diferentes têm usos distintos e que os ataques contextuais surgem depois de enfraquecer certos inimigos. [2]

**Aplicação ao God of Java:** os seis nós nos ramos Lâmina, Fúria e Defesa precisam representar decisões mecânicas visíveis: cadeia mais longa, ataque pesado/finisher, varredura de área, defesa e contra-ataque. A descrição da árvore já mostra custo e pré-requisitos; uma próxima rodada deve testar se XP obtido nos encontros permite uma escolha significativa sem desbloquear tudo antes do fim da demo. Melhorias futuras devem introduzir verbos ou escolhas, não apenas multiplicadores.

## Inimigos e chefes

Na avaliação contemporânea, a variedade de inimigos obriga alternar ataque e bloqueio; há combatentes comuns e criaturas maiores, enquanto os chefes são poucos, distintivos e pedem movimentação e timing próprios. O chefe final é descrito como uma confrontação em múltiplas fases. Essas observações sustentam diversidade funcional e fases legíveis, mas não demonstram qual composição de IA é ideal para God of Java. [2]

**Aplicação ao God of Java:** a horda já separa agressor, atacante tático à distância e build resistente; Dodoi e Silvio recebem segunda fase e telegráficos próprios. O próximo passo é verificar justiça em grupo: limitar sobreposição de ataques, permitir que o jogador leia projéteis no cenário escuro, dar à esquiva uma resposta/punição coerente e assegurar que atordoamentos curtos não neutralizem chefes em loop. Depois, criar apresentações e arenas próprias — sem anunciar líderes corporativos como encontros implementados antes de eles existirem.

## Narrativa, tom e ritmo

A análise da GameSpot descreve uma história apresentada aos poucos por flashbacks, que começa sem explicar todo o passado do protagonista e conecta essa informação à confrontação final. [2] Em entrevista, Jaffe diz que a equipe adaptou livremente os mitos gregos em função do que tornava a aventura e a jogabilidade mais interessantes. [1] A roteirista Marianne Krawczyk observa retrospectivamente que o primeiro God of War teve de estabelecer tom, mundo e personagem a partir de uma página em branco; a entrevista discute também escolhas dos jogos posteriores, portanto não deve ser usada para atribuir cada decisão narrativa do primeiro jogo a uma única pessoa. [6]

**Aplicação ao God of Java:** a sinopse agora apresenta Jefferson Riper, James Gosling, o Deus do C++, Python, o Pai de Todos, o experimento com Microsoft/Google/OpenAI/Nvidia, a morte controlada pelo cursor, o Inferno e o Chá de Java. A tela de resultado revela a traição de C e chama a morte de início, não conclusão da saga. A demo executa somente o prólogo: Inferno, ressurreição e guerra contra os líderes empresariais estão identificados como futuro, não jogável. Para converter a sinopse em campanha, escrever cenas por etapas e semear a revelação de C antes da fase de cursor; dar ao Chá de Java um custo emocional claro de uma única ressurreição; fechar o conteúdo atual com uma transição que não prometa uma luta ainda inexistente.

## Ordem recomendada

1. **Já aplicado nesta iteração:** orientar corpo e arma com o movimento, suavizar e recentralizar a câmera, estilizar ruínas/tempestade, diferenciar cadeias e papéis inimigos, ampliar a árvore e corrigir a cronologia exibida.
2. **Próxima rodada de gameplay:** câmera com oclusão/parede, defesa ativa, buffer de combos e alvo suave; equilibrar número de ameaças simultâneas e validar a leitura do telegráfico em resolução móvel.
3. **Próxima rodada de nível e chefes:** arenas e entradas próprias, segredos e rotas opcionais, comunicação da passagem entre salas, métricas/iteração de playtest.
4. **Expansão de campanha:** sequência do Inferno/Chá de Java, quatro líderes corporativos e confronto com C; cada arco só passa a ser descrito como jogável quando existir e for testado.

As referências abaixo tratam o jogo original de 2005, não o reboot de 2018. As adaptações acima são recomendações para este projeto; não autorizam copiar código, roteiro, personagens, animações, interface distintiva, som ou assets.

## Referências

[1]: https://www.ign.com/articles/2004/06/10/god-of-war-interview "God of War Interview — IGN"
[2]: https://www.gamespot.com/reviews/god-of-war-review/1900-6120758/ "God of War Review — GameSpot"
[3]: https://archive.org/download/SonyPlaystation2Manuals_201812/God%20of%20War%20%28USA%29.pdf "God of War para PlayStation 2 — manual dos EUA"
[4]: https://goombastomp.com/the-genius-of-god-of-wars-original-fixed-camera/ "The Genius of God of War’s Original Fixed Camera — Goomba Stomp"
[5]: https://kotaku.com/the-original-god-of-war-could-have-been-in-first-person-1847795753 "The Original God Of War Could Have Been In First-Person — Kotaku"
[6]: https://scriptmag.com/features/wga-nominated-god-of-war-writer-talks-kratos-greek-mythology "WGA Nom. God of War writer talks Kratos & Greek Mythology — Script"
