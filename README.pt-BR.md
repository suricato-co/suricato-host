<div align="center">

# suricato-host

[English](README.md) · **Português (Brasil)**

**Rode o seu mini app contra o app host de verdade, só a partir do repositório do mini app.**

Um comando clona o host, instala, sobe os dois dev servers, liga as portas no aparelho e abre o app.<br>
Feito para super apps e micro frontends em repositórios separados (React Native + Re.Pack, Module Federation ou qualquer coisa que sobe com um comando e escuta numa porta).

[![npm](https://img.shields.io/npm/v/@suricato-co/suricato-host?color=cb3837&logo=npm)](https://www.npmjs.com/package/@suricato-co/suricato-host)
![node](https://img.shields.io/badge/node-%E2%89%A522-339933?logo=node.js&logoColor=white)
![dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
![license](https://img.shields.io/badge/license-MIT-blue)

</div>

```bash
npm install --save-dev @suricato-co/suricato-host
npx suricato-host android
```

```
suricato-host 0.1.0
[1/7] Syncing host suri-kids@main
  already at 7f3b4e6
[2/7] Installing host dependencies
  up to date
[3/7] Starting dev servers
[home] ℹ Server listening at http://127.0.0.1:9001
[host] ℹ Server listening at http://127.0.0.1:8081
[4/7] Waiting for ports 9001 and 8081
[5/7] Reversing ports on emulator-5554: 8081, 9001
[6/7] Warming up the host bundle (http://localhost:8081/index.bundle?platform=android&dev=true)
  ready in 2.5s (7.6 MB)
[7/7] Native code unchanged, opening com.suricato.surikids

✔ Ready. Press Ctrl+C to stop.
```

> As mensagens do terminal são em inglês. Esta página explica tudo em português.

---

## Sumário

- [Por quê](#por-quê)
- [Como funciona](#como-funciona)
- [Começo rápido](#começo-rápido)
- [Configuração](#configuração)
- [Comandos](#comandos)
- [Flags e variáveis de ambiente](#flags-e-variáveis-de-ambiente)
- [O que acontece em cada execução](#o-que-acontece-em-cada-execução)
- [Receitas](#receitas)
- [Problemas comuns](#problemas-comuns)
- [Perguntas frequentes](#perguntas-frequentes)
- [Como contribuir](#como-contribuir)

## Por quê

Dividir um super app em mini apps, cada um no seu repositório, dá a cada equipe o próprio código, CI e deploy. Mas para *rodar* um mini app a equipe ainda precisa do host, e isso costuma virar uma página de wiki assim:

1. Clone o repositório do host (e mantenha atualizado).
2. Instale as dependências com o gerenciador de pacotes certo.
3. Suba o dev server do host na porta 8081 com `ALGUMA_FLAG=meu-mini-app`.
4. Suba o dev server do seu mini app na porta 9001.
5. Faça `adb reverse` das duas portas.
6. Compile e instale o host no emulador (só quando o código nativo mudou... ou era sempre?).

O `suricato-host` transforma essa página num arquivo de config e um comando. A equipe do host continua dona do host; a equipe do mini app não precisa aprender como ele sobe.

## Como funciona

```
 repositório do mini app                  ~/.suricato-host (cache)
┌─────────────────────────┐   git clone   ┌──────────────────────────────┐
│ suricato-host.config.mjs│──────────────▶│ github.com/acme/host/main    │
│ npm start  → :9001      │   (num ref)   │ install → start → :8081      │
└───────────┬─────────────┘               └──────────────┬───────────────┘
            │                                            │
            └───────────────┬────────────────────────────┘
                            ▼
                 adb reverse 8081, 9001
                            ▼
              📱 app host no emulador
         (carrega o seu mini app de localhost:9001)
```

- O host é clonado **uma vez por ref** num cache fora do seu projeto, como clone parcial (rápido, e funciona com qualquer branch, tag ou commit).
- As dependências são instaladas **só quando o lockfile do host muda**.
- O bundle do host é **aquecido antes de o app abrir**, para o app nunca pedir um bundle que ainda está compilando (é isso que costuma acabar em tela branca ou em "Unable to load script").
- O app nativo é compilado **só quando o código nativo do host muda** (ou quando o app não está no aparelho). Fora isso, a ferramenta só abre o app.
- Os dois dev servers rodam lado a lado com logs prefixados, e o **Ctrl+C encerra tudo**, inclusive os processos netos, então nenhuma porta fica presa.
- Zero dependências de runtime. Só módulos nativos do Node.

## Começo rápido

**1. Instale no seu mini app:**

```bash
npm install --save-dev @suricato-co/suricato-host
# ou: pnpm add -D @suricato-co/suricato-host
# ou: yarn add -D @suricato-co/suricato-host
```

**2. Crie o `suricato-host.config.mjs` na raiz do mini app:**

```js
import { defineConfig } from '@suricato-co/suricato-host'

export default defineConfig({
  host: {
    android: {
      applicationId: 'com.acme.superapp',
      run: 'npm run android'
    },
    env: { LOCAL_REMOTES: 'cart' },
    port: 8081,
    ref: 'main',
    repository: 'git@github.com:acme/superapp-host.git',
    start: 'npm start'
  },
  miniApp: {
    name: 'cart',
    port: 9001,
    start: 'npm start'
  }
})
```

Leia de cima para baixo: é exatamente o que acontece.

| Linha | Significado |
|---|---|
| `host.repository`, `host.ref` | Clona este repositório nesta branch, tag ou commit. |
| `host.start`, `host.port` | Roda `npm start` na pasta do host e espera a porta 8081. |
| `host.env` | Sobe o host com `LOCAL_REMOTES=cart`, para ele buscar o mini app cart da sua máquina ([por quê](#dizendo-ao-host-para-carregar-o-seu-mini-app-env)). |
| `host.android.run` | Compila e instala o app com `npm run android`. |
| `host.android.applicationId` | O app a abrir, e a conferir se já está instalado. |
| `miniApp.start`, `miniApp.port` | Roda `npm start` na pasta do seu mini app e espera a porta 9001. |
| `miniApp.name` | O rótulo dos logs do seu mini app. |

Só `repository`, `ref` e as duas portas são obrigatórios; os outros campos têm padrão ([Configuração](#configuração)). Escrever mesmo assim deixa a config óbvia para a próxima pessoa.

**3. Adicione scripts, para ninguém precisar decorar o comando:**

```json
{
  "scripts": {
    "host:android": "suricato-host android",
    "host:ios": "suricato-host ios"
  }
}
```

**4. Confira a sua máquina e rode:**

```bash
npx suricato-host doctor android
npm run host:android
```

A primeira execução clona, instala e compila o app nativo, então demora. Todas as seguintes sobem em segundos.

## Configuração

O arquivo é procurado na raiz do mini app, nesta ordem: `suricato-host.config.mjs`, `suricato-host.config.js`, `suricato-host.config.cjs`. Prefira o `.mjs`: ele funciona em qualquer projeto, com ou sem `"type": "module"`. Use `--config <caminho>` para apontar outro arquivo.

O `defineConfig` só devolve o que você passa; ele existe para deixar o arquivo legível. A CLI valida a config ao carregar e diz exatamente qual campo está errado (e sugere o nome certo quando você erra a digitação).

### Um exemplo completo

```js
import { defineConfig } from '@suricato-co/suricato-host'

export default defineConfig({
  host: {
    android: {
      applicationId: 'com.acme.superapp',
      extraPorts: [],
      run: 'pnpm android'
    },
    env: { LOCAL_REMOTES: 'cart' },
    install: 'pnpm install',
    ios: {
      bundleId: 'com.acme.superapp',
      run: 'pnpm ios'
    },
    nativePaths: ['packages/host/android', 'packages/host/ios', 'pnpm-lock.yaml'],
    packageManager: 'pnpm',
    port: 8081,
    ref: 'v3.2.0',
    repository: 'git@github.com:acme/superapp.git',
    start: 'pnpm dev'
  },
  miniApp: {
    env: {},
    name: 'cart',
    port: 9001,
    start: 'pnpm start'
  }
})
```

### `host`

| Campo | Obrigatório | Padrão | O que faz |
|---|:---:|---|---|
| `repository` | ✅ | | URL do git do host (`git@…`, `https://…`, `ssh://…` ou um caminho local). Usa as credenciais do git da sua máquina. |
| `ref` | ✅ | | Branch, tag ou SHA de commit. **Tag** é a escolha mais segura para times grandes: o host só muda quando você sobe a tag. |
| `port` | ✅ | | Porta do dev server do host. |
| `packageManager` | | detectado | `npm`, `pnpm`, `yarn` ou `bun`. Detectado pelo campo `packageManager` do `package.json` do host e, depois, pelo lockfile. |
| `install` | | depende do gerenciador | `pnpm install --frozen-lockfile`, `npm ci`, `yarn install --immutable` (Berry) ou `--frozen-lockfile` (v1), `bun install --frozen-lockfile`. |
| `start` | | `<pm> run start` | Sobe o dev server do host. |
| `env` | | `{}` | Variáveis com que o host sobe, por exemplo `{ LOCAL_REMOTES: 'cart' }` (veja [abaixo](#dizendo-ao-host-para-carregar-o-seu-mini-app-env)). Também usadas no `run` nativo. |
| `nativePaths` | | `android`, `ios`, `package.json` (os que existirem) | Caminhos, relativos à raiz do host, cujo conteúdo decide quando é preciso recompilar o app nativo. |
| `startTimeout` | | `120000` | Milissegundos para a `port` aceitar conexão (também é o limite do warm-up). |
| `warmup` | | `/index.bundle?platform={platform}&dev=true` | Caminho pedido ao dev server do host antes de abrir o app, para o primeiro bundle já estar compilado. `{platform}` vira `android` ou `ios`. Use `false` para pular. Se o warm-up falhar, só aparece um aviso. |
| `android.applicationId` | | | Nome do pacote Android. **Preencha**: sem ele a ferramenta não sabe se o app está instalado, então compila toda vez. |
| `android.run` | | `<pm> run android` | Compila e instala o host. Não pode subir um segundo bundler: no React Native use `react-native run-android --no-packager`. |
| `android.extraPorts` | | `[]` | Mais portas para o `adb reverse` (por exemplo, outro mini app local). |
| `ios.bundleId` | | | Bundle id do iOS. Mesmo papel do `applicationId`. |
| `ios.run` | | `<pm> run ios` | Compila e instala no simulador. No React Native: `react-native run-ios --no-packager`. |

### `miniApp`

| Campo | Obrigatório | Padrão | O que faz |
|---|:---:|---|---|
| `port` | ✅ | | Porta do dev server do seu mini app. |
| `name` | | `name` do `package.json` sem escopo | Usado no prefixo dos logs. |
| `start` | | `<pm> run start` | Sobe o dev server do seu mini app (roda no diretório atual). |
| `env` | | `{}` | Variáveis com que o dev server do seu mini app sobe. |
| `startTimeout` | | `120000` | Milissegundos para a `port` responder. |

### Dizendo ao host para carregar o seu mini app (`env`)

Num setup com Module Federation, é o **host** que decide de onde vem cada mini app: de uma CDN em produção, da sua máquina enquanto você trabalha num mini app. A maioria dos hosts faz essa troca com uma variável de ambiente lida pela config do bundler, por exemplo no `rspack.config.mjs` do host:

```js
const localRemotes = (process.env.LOCAL_REMOTES ?? '').split(',')

const getRemoteUrl = ({ name, port }) => (localRemotes.includes(name)
  ? `http://localhost:${port}/android/mf-manifest.json`
  : `https://cdn.acme.com/${name}/android/mf-manifest.json`)
```

Então você diz ao suricato-host para subir o host com essa variável:

```js
host: {
  env: { LOCAL_REMOTES: 'cart' }
}
```

Só isso: o dev server do host (e o build nativo) sobem com `LOCAL_REMOTES=cart`.

- `LOCAL_REMOTES` é só um nome de exemplo: use a variável que o seu host lê.
- Se o seu host ainda não tem uma chave assim, adicione uma vez lá. É uma mudança no host, não algo que o suricato-host faz por você.
- Se o seu host já busca todos os remotes do localhost em desenvolvimento, você não precisa do `env`.
- O `miniApp.env` funciona do mesmo jeito, para o dev server do seu mini app.

As variáveis são mescladas nesta ordem, e a última ganha: o seu shell, depois as variáveis que a ferramenta injeta, depois o `env`.

A ferramenta injeta estas variáveis nos dois dev servers e no `run` nativo:

| Variável | Valor |
|---|---|
| `SURICATO_HOST` | `1` |
| `SURICATO_HOST_DIR` | A pasta do host (clone do cache ou `--host-path`) |
| `SURICATO_HOST_DEVICE` | O serial do aparelho ou o UDID do simulador (só no `run` nativo) |
| `SURICATO_MINI_APP_DIR` | A pasta do seu mini app |
| `SURICATO_MINI_APP_NAME` | `miniApp.name` |
| `SURICATO_MINI_APP_PORT` | `miniApp.port` |
| `FORCE_COLOR` | `1`, para os servidores manterem as cores (a não ser com `NO_COLOR`) |

## Comandos

| Comando | O que faz |
|---|---|
| `suricato-host android` | Sincroniza o host, sobe os dois servidores, faz o reverse das portas e compila ou abre o app no Android. |
| `suricato-host ios` | O mesmo no simulador de iOS (macOS com Xcode). |
| `suricato-host start` | Sincroniza o host e sobe os dois servidores, sem mexer em aparelho. Útil quando o app já está aberto. |
| `suricato-host sync` | Só clona ou atualiza o host e instala as dependências. Bom para preparar uma máquina com antecedência. |
| `suricato-host doctor [android\|ios]` | Confere Node, git, gerenciadores de pacotes, acesso ao repositório do host, portas e aparelhos, com a correção de cada problema. |
| `suricato-host clean` | Remove o clone do ref atual do cache. Com `--all`, remove o cache inteiro. |

## Flags e variáveis de ambiente

| Flag | Comandos | Efeito |
|---|---|---|
| `--config <caminho>` | todos | Usa outro arquivo de config. |
| `--ref <ref>` | android, ios, start, sync, clean | Usa outra branch, tag ou commit só nesta execução. |
| `--host-path <pasta>` | android, ios, start, sync | Usa a sua própria cópia do host no lugar do cache. Sem fetch e sem checkout: os seus arquivos não são tocados. |
| `--offline` | android, ios, start, sync | Não faz fetch. Usa o clone do cache como está. |
| `--no-install` | android, ios, start, sync | Pula a instalação das dependências do host. |
| `--rebuild` | android, ios | Compila o app nativo mesmo sem mudança. |
| `--device <id>` | android, ios | Serial do adb ou UDID do simulador. Obrigatório quando há mais de um conectado. |
| `--all` | clean | Remove o cache inteiro. |
| `--verbose` | todos | Mostra cada comando executado e quanto tempo cada etapa levou. |

| Variável | Efeito |
|---|---|
| `SURICATO_HOST_HOME` | Onde fica o cache. Padrão: `~/.suricato-host`. |
| `NO_COLOR` | Desliga as cores. |

Códigos de saída: `0` ok (Ctrl+C incluído), `1` config ou argumentos, `2` ambiente (ferramenta ausente, nenhum aparelho, porta ocupada), `3` git, `4` um comando falhou ou um dev server morreu, `5` timeout esperando uma porta.

## O que acontece em cada execução

| Etapa | Primeira execução | Execuções seguintes |
|---|---|---|
| Sync | Clone parcial em `~/.suricato-host/<host>/<owner>/<repo>/<ref>` | Branch: fetch e vai para o commit mais novo. Tag ou SHA: fica parado. |
| Instalação | Roda o `install` | Só se o lockfile mudou ou se o `node_modules` sumiu |
| Dev servers | Sobe os dois e espera as duas portas | Igual |
| Aparelho | `adb reverse` (Android) | Igual |
| Warm-up | Pede o bundle do host e espera compilar | Igual (segundos, o dev server guarda em cache) |
| App nativo | Compila e instala | Só se algum arquivo em `nativePaths` mudou, ou se o app sumiu. Senão, só abre. O estado do build é guardado por aparelho: emulador pelo nome do AVD (o serial muda a cada boot), aparelho real pelo serial, simulador pelo UDID. |

O clone do cache é descartável. Se alguém editar à mão, a ferramenta se recusa a mexer nele e pede para você rodar `suricato-host clean`. Para mexer no host e no mini app ao mesmo tempo, use `--host-path ../meu-host`.

## Receitas

### React Native + Re.Pack (Module Federation)

O host lê o `LOCAL_REMOTES` para saber quais remotes vêm do localhost (o lado do host está em [Dizendo ao host para carregar o seu mini app](#dizendo-ao-host-para-carregar-o-seu-mini-app-env)):

```js
export default defineConfig({
  host: {
    android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager' },
    env: { LOCAL_REMOTES: 'cart' },
    port: 8081,
    ref: 'main',
    repository: 'git@github.com:acme/superapp-host.git',
    start: 'npx react-native start --port 8081'
  },
  miniApp: {
    port: 9001,
    start: 'npx react-native start --port 9001'
  }
})
```

### Host num monorepo

Aponte os comandos e o `nativePaths` para o pacote que tem o app nativo:

```js
host: {
  android: { applicationId: 'com.acme.superapp', run: 'pnpm --filter @acme/host android' },
  nativePaths: ['packages/host/android', 'packages/host/package.json', 'pnpm-lock.yaml'],
  start: 'pnpm --filter @acme/host start'
}
```

### Fixar o host numa versão

```js
host: { ref: 'v3.2.0' }
```

Suba a tag quando quiser o host novo. Para testar outra coisa numa execução só: `npx suricato-host android --ref main`.

### Host web (Vite, Rspack, Webpack Module Federation)

Na web não há etapa de aparelho, então use o `start`:

```bash
npx suricato-host start
```

Os dois dev servers sobem com logs prefixados, e o Ctrl+C derruba os dois.

### Mais de um aparelho conectado

O `--device` escolhe onde a ferramenta faz o reverse das portas e abre o app, e o Gradle também respeita (a ferramenta define o `ANDROID_SERIAL`). Já a CLI do React Native abre o app em **todos** os aparelhos conectados, a não ser que você diga qual. Passe o aparelho que a ferramenta escolheu:

```js
android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager --deviceId "$SURICATO_HOST_DEVICE"' },
ios: { bundleId: 'com.acme.superapp', run: 'npx react-native run-ios --no-packager --udid "$SURICATO_HOST_DEVICE"' }
```

## Problemas comuns

<details>
<summary><b>A porta 8081 já está em uso</b></summary>

Outro bundler ainda está rodando (talvez num terminal esquecido). O `lsof -i :8081` mostra qual. Encerre e rode de novo. O próprio `suricato-host` sempre libera as portas no Ctrl+C.
</details>

<details>
<summary><b>O app abre em branco, fica em "Bundling… 9%" ou mostra "Unable to load script"</b></summary>

O app pediu o bundle enquanto o dev server ainda compilava pela primeira vez. A etapa de warm-up evita isso. Confira se o `host.warmup` aponta para o bundle de entrada (o padrão é o do React Native: `/index.bundle?platform={platform}&dev=true`). Se o warm-up mostrar um aviso, corrija o caminho. Para destravar uma sessão que já travou, recarregue com `R` `R`.
</details>

<details>
<summary><b>O clone do host no cache tem alterações locais</b></summary>

Alguém editou arquivos dentro de `~/.suricato-host`. O clone é descartável: rode `npx suricato-host clean`. Se você quer mudar o host, clone ele por conta própria e use `--host-path`.
</details>

<details>
<summary><b>Ele recompila o app nativo toda vez</b></summary>

Preencha o `host.android.applicationId` (ou o `host.ios.bundleId`). Sem ele a ferramenta não consegue saber se o app está instalado, então sempre compila.
</details>

<details>
<summary><b>Ele não recompilou depois de uma mudança nativa</b></summary>

O arquivo alterado está fora do `host.nativePaths`. Adicione a pasta dele, ou rode uma vez com `--rebuild`.
</details>

<details>
<summary><b>INSTALL_FAILED_UPDATE_INCOMPATIBLE no Android</b></summary>

O aparelho tem uma build do app assinada com outra chave (por exemplo, a da loja). Desinstale (`adb uninstall <applicationId>`) ou use outro emulador.
</details>

<details>
<summary><b>Permission denied (publickey) ao clonar</b></summary>

O repositório do host é privado e o seu git não consegue ler. Teste com `git ls-remote <repository>`. Peça acesso de leitura, ou configure chaves SSH ou o `gh auth setup-git`.
</details>

<details>
<summary><b>Os atalhos de teclado do dev server não funcionam</b></summary>

Os servidores rodam em segundo plano com a saída canalizada, então os atalhos ficam desligados. Recarregue pelo aparelho (menu de dev, ou `R` `R` no Android).
</details>

## Perguntas frequentes

**Funciona sem React Native?**
Sim. Só precisa de um comando que sobe um servidor numa porta. As etapas de aparelho são para Android e iOS; o `start` funciona com qualquer coisa.

**Onde fica o cache, e quanto ele ocupa?**
Em `~/.suricato-host` (ou em `SURICATO_HOST_HOME`). Cada ref tem o próprio clone e o próprio `node_modules`. O `suricato-host doctor` mostra o tamanho, e o `suricato-host clean --all` apaga tudo.

**Ele envia alguma coisa para algum lugar?**
Não. Ele só roda `git`, o seu gerenciador de pacotes, o `adb` e o `xcrun`. Não tem telemetria.

**O pnpm 11 diz que a versão é nova demais, ou coloca o pacote em `minimumReleaseAgeExclude`?**
O pnpm 11 espera um dia antes de instalar uma versão recém-publicada (`minimumReleaseAge`). Logo depois de um lançamento, ele recusa a instalação ou, quando você adiciona o pacote na mão, grava uma exceção no `pnpm-workspace.yaml`. Nos dois casos é o pnpm te protegendo, não um problema do pacote: espere um dia, ou mantenha a exceção se o seu time permitir.

**Quais gerenciadores de pacotes são testados?**
npm, pnpm, Yarn 1 e Yarn 4 (com Plug'n'Play), como mini app e como host, em todas as direções. O host sempre roda com um ambiente limpo: as variáveis que o gerenciador do seu mini app define para os próprios scripts (`npm_*`, o carregador PnP do Yarn no `NODE_OPTIONS`, o seu `node_modules/.bin` no `PATH`) nunca chegam ao host. O Bun deve funcionar do mesmo jeito, mas ainda não foi testado.

**Windows?**
Deve funcionar, mas por enquanto só macOS e Linux são testados no CI.

**Vários mini apps ao mesmo tempo?**
Ainda não. Rode o mini app em que você está trabalhando; o host carrega os outros do jeito de sempre. Portas extras podem ser ligadas com `android.extraPorts`.

## Como contribuir

Issues e pull requests são bem-vindos. Leia antes o [CONTRIBUTING.md](CONTRIBUTING.md) (em inglês): o estilo de código é rígido e curto.

```bash
pnpm install
pnpm lint
pnpm test
```

## Licença

[MIT](LICENSE) © Suricato
