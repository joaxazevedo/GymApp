# Academia: ficha de treino para iPhone

PWA em HTML, CSS e JavaScript puro, sem build e sem dependências.

## Como funciona
- **Código:** repositório público, publicado no GitHub Pages.
- **Dados:** IndexedDB no iPhone (funciona offline).
- **Backup:** repositório **privado**, pela API do GitHub: `ficha.json` e um `historico/AAAA-MM.json` por mês.
- Registros têm `id` e `atualizado`; na sincronização vence o mais recente. Apagar marca `apagado: true`
  (o registro continua no arquivo e no histórico de commits).

## Fichas e treinos
`ficha.json` tem o catálogo `exercicios` (compartilhado, para o histórico valer entre fichas) e a lista
`fichas`, cada uma com início, revisão, mínimo de treinos e `treinos` (A, B, C pela ordem).
`ativa` indica a ficha em uso. Um treino conta como um dia com pelo menos um registro.

## Tipos de exercício
Cada exercício do catálogo tem um `tipo` (sem `tipo` = `carga`): `carga` (séries, reps, carga e unidade),
`minutos` (caminhada), `tempo` (séries x segundos, prancha) e `reps` (séries x reps, sem carga).

## Treino ativo
- **Iniciar treino** (aba Treino) marca data e hora; a sessão em andamento fica só no aparelho.
- Com o treino ativo, o app muda de visual (vermelho, faixa listrada com o tempo, botões em caixa alta).
- Passadas 4 h abertas, aparece uma tela: **Concluir às HH:MM** (hora do último registro), **Concluir agora**
  ou **Completar atividades** (volta ao treino e silencia o aviso por 1 h).
- **Concluir treino** grava um registro `__sessao` (início e fim), que sincroniza e aparece no histórico.

## Arquivos
| Arquivo | Função |
|---|---|
| `index.html`, `styles.css` | Tela |
| `js/app.js` | Telas, backup e eventos |
| `js/db.js` | IndexedDB |
| `js/github.js` | Sincronização |
| `js/merge.js` | União de registros |
| `js/ficha.js` | Ficha inicial, migração e regras de fichas/treinos |
| `js/fichas.js` | Tela de fichas |
| `js/sessao.js` | Treino ativo: início, faixa com tempo, aviso após 4 h, visual |
| `js/ui.js` | Criação de elementos |
| `sw.js`, `manifest.webmanifest` | Offline e instalação |

## Usar no VS Code
1. Abra a pasta `GymApp` (File > Open Folder).
2. Instale a extensão **Live Server** quando o VS Code sugerir.
3. Clique em **Go Live** (ou rode `python -m http.server 5500`) e abra `http://localhost:5500`.
4. No F12, aba Application, dá para ver IndexedDB e o service worker. Durante o desenvolvimento,
   marque **Bypass for network** em Service Workers, senão aparece a versão em cache.

## Publicar
1. O repositório `GymApp` precisa ser público para o GitHub Pages no plano grátis.
2. Para trabalhar no PC: `git clone https://github.com/joaxazevedo/GymApp.git` e abra a pasta no VS Code.
3. Settings > Pages > Deploy from a branch > `main` / `(root)`.
4. O endereço será `https://joaxazevedo.github.io/GymApp/`.

## Repositório de dados e token
1. Use o repositório **privado** `GymData` (já criado).
2. GitHub > Settings > Developer settings > Fine-grained tokens > Generate new token.
3. Repository access: **Only select repositories** > `GymData`.
4. Permissions > Repository > **Contents: Read and write**. Anote a validade: vencido, gere outro.

## Instalar no iPhone
1. Abra o endereço no Safari > Compartilhar > **Adicionar à Tela de Início**.
2. **Abra pelo ícone** (o armazenamento do app instalado é separado do Safari).
3. Ajustes: preencha usuário, repositório e token.
4. Ajustes > Importar arquivo: escolha `historico-inicial.json` (uma vez).

## Desenvolver pelo iPhone
No Safari, abra `github.dev/joaxazevedo/GymApp` (a tela é apertada) ou use Working Copy com um editor.

## Publicar uma alteração
Aumente a versão em `versao.js` (correção: 0.2.1 → 0.2.2; funcionalidade: 0.2.1 → 0.3.0), faça commit e push. Feche e reabra o app (às vezes duas vezes).
Arquivo novo? Inclua na lista `ARQUIVOS`.

## Cuidados
- O token fica no `localStorage`. Todos os seus sites em `joaxazevedo.github.io` compartilham a mesma
  origem, então não publique nessa conta páginas com scripts de terceiros.
- Nunca faça commit de token ou backup no repositório público.
- Editar a ficha em dois aparelhos ao mesmo tempo: vence a última alteração.

## Próximos passos possíveis
Editar e reordenar exercícios, gráfico de evolução, cronômetro de descanso.
