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
suricato-host 0.1.3
[1/7] Syncing host superapp-host@main
  already at 3f9c2a1
[2/7] Installing host dependencies
  up to date
[3/7] Starting dev servers
[cart] ℹ Server listening at http://127.0.0.1:9001
[host] ℹ Server listening at http://127.0.0.1:8081
[4/7] Waiting for ports 9001 and 8081
[5/7] Reversing ports on emulator-5554: 8081, 9001
[6/7] Warming up the host bundle (http://localhost:8081/index.bundle?platform=android&dev=true)
  ready in 2.5s (7.6 MB)
[7/7] Native code unchanged, opening com.acme.superapp

✔ Ready. Press r to reload, j to open DevTools, Ctrl+C to stop.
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
- [Por dentro](#por-dentro)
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
    envFile: '.env.host',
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
| `packageManager` | | detectado ([como](#padrões-o-que-o-suricato-host-preenche)) | `npm`, `pnpm`, `yarn` ou `bun`. |
| `install` | | depende do gerenciador ([lista](#padrões-o-que-o-suricato-host-preenche)) | Instala as dependências do host. |
| `start` | | `npm run start`, com o gerenciador do host ([como](#padrões-o-que-o-suricato-host-preenche)) | Sobe o dev server do host. |
| `env` | | `{}` | Variáveis com que o host sobe, por exemplo `{ LOCAL_REMOTES: 'cart' }` (veja [abaixo](#dizendo-ao-host-para-carregar-o-seu-mini-app-env)). Também usadas no `run` nativo. |
| `envFile` | | | Caminho, relativo à raiz do mini app, de um arquivo `.env` com variáveis que só o host recebe, por exemplo `'.env.host'` (veja [abaixo](#dando-ao-host-um-arquivo-de-env-só-dele-envfile)). Usado no `install`, no `start` e no `run` nativo. |
| `nativePaths` | | `android`, `ios` e `package.json`, se existirem ([como](#padrões-o-que-o-suricato-host-preenche)) | Caminhos, relativos à raiz do host, cujo conteúdo decide quando é preciso recompilar o app nativo. |
| `startTimeout` | | `120000` | Milissegundos para a `port` aceitar conexão (também é o limite do warm-up). |
| `warmup` | | o bundle do React Native ([detalhes](#o-warm-up)) | Caminho pedido ao dev server do host antes de abrir o app, para o primeiro bundle já estar compilado. `false` desliga. |
| `android.applicationId` | | | Nome do pacote Android. **Preencha**: sem ele a ferramenta não sabe se o app está instalado, então compila toda vez. |
| `android.run` | | `npm run android`, com o gerenciador do host ([como](#padrões-o-que-o-suricato-host-preenche)) | Compila e instala o host. Não pode subir um segundo bundler: no React Native use `react-native run-android --no-packager`. |
| `android.extraPorts` | | `[]` | Mais portas para o `adb reverse` (por exemplo, outro mini app local). |
| `ios.bundleId` | | | Bundle id do iOS. Mesmo papel do `applicationId`. |
| `ios.run` | | `npm run ios`, com o gerenciador do host ([como](#padrões-o-que-o-suricato-host-preenche)) | Compila e instala no simulador. No React Native: `react-native run-ios --no-packager`. |

### `miniApp`

| Campo | Obrigatório | Padrão | O que faz |
|---|:---:|---|---|
| `port` | ✅ | | Porta do dev server do seu mini app. |
| `name` | | tirado do seu `package.json` ([como](#padrões-o-que-o-suricato-host-preenche)) | Usado no prefixo dos logs. |
| `start` | | `npm run start`, com o seu gerenciador ([como](#padrões-o-que-o-suricato-host-preenche)) | Sobe o dev server do seu mini app (roda no diretório atual). |
| `env` | | `{}` | Variáveis com que o dev server do seu mini app sobe. |
| `liveReload` | | `false` | Recarrega o app inteiro cada vez que o seu mini app recompila. Só para Re.Pack, e só quando o Fast Refresh não funciona ([quando usar](#live-reload)). |
| `startTimeout` | | `120000` | Milissegundos para a `port` responder. |

### Live reload

Com o Re.Pack, salvar um arquivo do seu mini app já atualiza o app: o Re.Pack põe um cliente de Fast Refresh dentro do container do mini app, ligado na `miniApp.port`. Ele troca o componente e mantém a tela e o estado. Deixe o `liveReload` desligado.

Se o Fast Refresh não funciona no seu projeto, [descubra primeiro o motivo](#um-arquivo-salvo-não-chega-ao-app). Enquanto não corrige, ligue o live reload:

```js
miniApp: {
  liveReload: true,
  port: 9001
}
```

O suricato-host passa a ouvir as compilações do dev server do seu mini app e pede o reload ao host, o mesmo que apertar `r`. Conheça os limites:

- Ele recarrega o app inteiro, então você perde a tela atual e o estado dela.
- A primeira compilação não recarrega: ela é o app carregando o seu mini app.
- Um erro de sintaxe também recarrega, porque o Re.Pack avisa que essa compilação terminou do mesmo jeito.
- Ele precisa de um dev server do Re.Pack na `miniApp.port`. Com outro bundler, o suricato-host mostra um aviso e segue sem ele.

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

### Dando ao host um arquivo de env só dele (`envFile`)

O host é outro projeto, com variáveis só dele: URLs de API, chaves, um token de registry. Elas não estão no repositório dele, então um clone novo não as tem, e não devem ser escritas na sua config, que vai para o git. Coloque num arquivo ao lado da config:

```bash
# .env.host
API_URL=https://staging.acme.com
API_KEY=sua-chave
```

```js
host: {
  env: { LOCAL_REMOTES: 'cart' },
  envFile: '.env.host'
}
```

O `install`, o `start` e o `run` nativo do host recebem essas variáveis. O seu mini app nunca as vê, e o `.env` do próprio mini app não é tocado.

- **Coloque o arquivo no `.gitignore`.** Uma linha `.env` lá não cobre o `.env.host`. Commite um `.env.host.example` com os nomes e sem valores, para o time saber o que preencher.
- O caminho é relativo à raiz do mini app (`../shared/.env.host` e caminhos absolutos também funcionam).
- Se o arquivo não existir, o suricato-host para antes de clonar e avisa. O `suricato-host doctor` também confere.
- Se a variável estiver nos dois, o `env` ganha do `envFile`.
- Só a quantidade de variáveis aparece no terminal, nunca os nomes ou os valores.
- O formato é o de sempre, `NOME=valor`, com aspas, comentários `#` e `export` aceitos. `${OUTRA}` não é expandido.
- Mudar o arquivo não recompila o app nativo. Se o seu código nativo grava uma variável no app, rode uma vez com `--rebuild`.

O suricato-host passa os valores como variáveis de ambiente; ele não grava um arquivo dentro do clone. Isso basta para tudo que lê `process.env`. Se o seu host lê o **arquivo** `.env` (é o caso do `react-native-config`), copie no comando de start:

```js
host: {
  start: 'cp "$SURICATO_MINI_APP_DIR/.env.host" .env && npm start'
}
```

Com `--host-path`, esse comando substitui o `.env` da sua própria cópia do host.

Precisa de um valor que o suricato-host já conhece, como o aparelho que ele escolheu? Veja [Variáveis que o suricato-host passa aos seus comandos](#variáveis-que-o-suricato-host-passa-aos-seus-comandos).

## Comandos

| Comando | O que faz |
|---|---|
| `suricato-host android` | Sincroniza o host, sobe os dois servidores, faz o reverse das portas e compila ou abre o app no Android. |
| `suricato-host ios` | O mesmo no simulador de iOS (macOS com Xcode). |
| `suricato-host start` | Sincroniza o host e sobe os dois servidores, sem mexer em aparelho. Útil quando o app já está aberto. |
| `suricato-host sync` | Só clona ou atualiza o host e instala as dependências. Bom para preparar uma máquina com antecedência. |
| `suricato-host debug` | Abre o React Native DevTools do host que já está rodando, a partir de outro terminal ou de um script. O mesmo que apertar `j`. |
| `suricato-host reload` | Recarrega os apps conectados ao host que já está rodando. O mesmo que apertar `r`. |
| `suricato-host doctor [android\|ios]` | Confere Node, git, gerenciadores de pacotes, acesso ao repositório do host, portas e aparelhos, com a correção de cada problema. |
| `suricato-host clean` | Remove o clone do ref atual do cache. Com `--all`, remove o cache inteiro. |

### Teclas com os servidores rodando

| Tecla | O que faz |
|---|---|
| `r` | Recarrega todos os apps conectados ao host. |
| `j` | Abre o React Native DevTools do host. O mini app roda no mesmo runtime JavaScript, então o código dele também aparece lá. |
| `Ctrl+C` | Encerra os dois servidores. |

As teclas funcionam depois do `Ready`, e só em terminal interativo: no CI, ou com `< /dev/null`, o stdin não é tocado. Enquanto elas estão ativas, o `Ctrl+Z` não suspende o processo.

O `j` e o `suricato-host debug` chamam `POST /open-debugger` na `host.port`, um endpoint do dev server do React Native, então o host precisa ser um app React Native rodando em build de debug. Com mais de um app conectado, o DevTools abre para o último.

O `r` e o `suricato-host reload` chamam `POST /reload` na mesma porta. O dev server aceita o pedido mesmo sem app conectado, então o `Reload sent` não prova que algum app recarregou: com o Re.Pack, o log do host avisa quando ninguém estava ouvindo.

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

Códigos de saída: `0` ok (Ctrl+C incluído), `1` config ou argumentos, `2` ambiente (ferramenta ausente, nenhum aparelho, porta ocupada, nenhum app para o `debug`, nenhum host para o `debug` ou o `reload`), `3` git, `4` um comando falhou ou um dev server morreu, `5` timeout esperando uma porta.

## O que acontece em cada execução

| Etapa | Primeira execução | Execuções seguintes |
|---|---|---|
| Sync | Clone parcial em `~/.suricato-host/<host>/<owner>/<repo>/<ref>` | Branch: fetch e vai para o commit mais novo. Tag ou SHA: fica parado. |
| Instalação | Roda o `install` | Só se o lockfile mudou ou se o `node_modules` sumiu |
| Dev servers | Sobe os dois e espera as duas portas | Igual |
| Aparelho | `adb reverse` (Android) | Igual |
| Warm-up | Pede o bundle do host e espera compilar | Igual (segundos, o dev server guarda em cache) |
| App nativo | Compila e instala | Só se algum arquivo em `nativePaths` mudou, ou se o app sumiu. Senão, só abre. O estado do build é guardado por aparelho: emulador pelo nome do AVD (o serial muda a cada boot), aparelho real pelo serial, simulador pelo UDID. |
| Rede local (Android 17+) | Concede a `android.permission.ACCESS_LOCAL_NETWORK` se o app pede e ainda não tem, e reabre o app ([detalhes](#a-permissão-de-rede-local-android-17)) | Só quando a permissão está faltando |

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

Diga ao suricato-host qual aparelho usar:

```bash
npx suricato-host android --device emulator-5554
```

Já a CLI do React Native abre o app em **todos** os aparelhos conectados, a não ser que você diga qual. Escreva o mesmo aparelho no seu comando de build:

```js
android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager --deviceId emulator-5554' }
```

Para não escrever o aparelho duas vezes, veja [Variáveis que o suricato-host passa aos seus comandos](#variáveis-que-o-suricato-host-passa-aos-seus-comandos).

## Por dentro

Os exemplos acima só usam valores que você mesmo escreve. Esta seção explica o que o suricato-host descobre ou adiciona sozinho. Você não precisa disso para começar, mas é bom saber que existe.

### Padrões: o que o suricato-host preenche

Quando você deixa um campo de fora, o suricato-host preenche. Escreva o campo para ver e controlar o valor exato. O `--verbose` mostra cada comando que ele roda.

| Campo que você não escreveu | O que ele usa | De onde vem |
|---|---|---|
| `host.packageManager` | `npm`, `pnpm`, `yarn` ou `bun` | 1. O campo `packageManager` do `package.json` do host (`"pnpm@11.22.0"` quer dizer pnpm). 2. O lockfile do host: `pnpm-lock.yaml`, `yarn.lock`, `bun.lock` ou `package-lock.json`. 3. `npm`. O gerenciador do seu mini app é descoberto do mesmo jeito, na sua pasta. |
| `host.install` | `npm ci`, `pnpm install --frozen-lockfile`, `yarn install --frozen-lockfile` (Yarn 1), `yarn install --immutable` (Yarn 2+), `bun install --frozen-lockfile` | O gerenciador do host. As versões congeladas nunca reescrevem o lockfile do host. |
| `host.start`, `miniApp.start` | `<gerenciador> run start`, por exemplo `pnpm run start` | O gerenciador de cada lado. |
| `host.android.run`, `host.ios.run` | `<gerenciador> run android` / `run ios` | O gerenciador do host. |
| `miniApp.name` | o `name` do seu `package.json` sem o escopo | `"@acme/cart"` vira `cart`. Sem `name`, o nome da pasta. |
| `host.nativePaths` | `android`, `ios` e `package.json` | Só os que existem na raiz do host. |
| `host.startTimeout`, `miniApp.startTimeout` | `120000` | Dois minutos. |
| `miniApp.liveReload` | `false` | Desligado: quem atualiza o app é o Fast Refresh do próprio Re.Pack. |
| `host.warmup` | `/index.bundle?platform={platform}&dev=true` | Veja [O warm-up](#o-warm-up). |

### O warm-up

Antes de abrir o app, o suricato-host baixa uma vez o bundle do app pelo dev server do host e espera ficar pronto. O dev server compila nessa primeira requisição e guarda na memória, então quando o app pede logo depois, a resposta é imediata.

Sem isso, o app pode pedir o bundle enquanto ele ainda compila e travar em "Bundling…", na tela branca ou em "Unable to load script".

- O caminho padrão, `/index.bundle?platform={platform}&dev=true`, é o do React Native (Metro e Re.Pack).
- `{platform}` é o único marcador: ele vira `android` no `suricato-host android` e `ios` no `suricato-host ios`. Então, no Android, a requisição é `http://localhost:8081/index.bundle?platform=android&dev=true`.
- Se a sua entrada tem outro nome, escreva o caminho: `warmup: '/main.bundle?platform={platform}&dev=true'`.
- `warmup: false` desliga. Se o warm-up falhar, o suricato-host mostra um aviso e segue.

### A permissão de rede local (Android 17+)

A partir do Android 17 (API 37), o app precisa da permissão `android.permission.ACCESS_LOCAL_NETWORK` para falar com os dev servers, mesmo pelo `adb reverse`. Sem ela, a build de debug mostra "Unable to load script". O React Native declara essa permissão no manifesto das builds de debug, então o app pode pedir, mas alguém precisa aceitar o aviso.

O suricato-host concede a permissão no `suricato-host android`, para ninguém precisar tocar no aviso nem lembrar de um comando do `adb`:

1. Lê o nível de API do aparelho (`adb shell getprop ro.build.version.sdk`). Abaixo de 37, não faz nada.
2. Confere o app com `adb shell dumpsys package <applicationId>`. Se o app não pede a permissão, ou já tem, não faz nada.
3. Senão, roda `adb shell pm grant <applicationId> android.permission.ACCESS_LOCAL_NETWORK` e mostra `Granted android.permission.ACCESS_LOCAL_NETWORK (Android API 37)`.
4. Reabre o app (`adb shell am force-stop` e abre de novo), porque um app que já estava aberto não tenta o dev server de novo sozinho.

Isso roda depois de um build e antes de abrir o app. Se a concessão falhar, o suricato-host mostra um aviso e segue: aceite o aviso no aparelho. A permissão só existe na build de debug que o app declara; o suricato-host nunca mexe no seu manifesto.

### Variáveis que o suricato-host passa aos seus comandos

Os dois comandos de `start` (o seu e o do host) e o `run` nativo do host recebem algumas variáveis de ambiente a mais. Você pode usá-las dentro dos seus próprios comandos. O `install` do host não as recebe: da sua config, ele só recebe o `host.envFile`.

| Variável | Valor |
|---|---|
| `SURICATO_HOST` | Sempre `1`, para um script saber que está rodando pelo suricato-host. |
| `SURICATO_HOST_DIR` | A pasta do host (o clone do cache, ou o seu `--host-path`). |
| `SURICATO_HOST_DEVICE` | O aparelho que a ferramenta escolheu: um serial do adb ou um UDID de simulador. Só no `run` nativo. |
| `SURICATO_MINI_APP_DIR` | A pasta do seu mini app. |
| `SURICATO_MINI_APP_NAME` | O `miniApp.name`. |
| `SURICATO_MINI_APP_PORT` | O `miniApp.port`. |
| `FORCE_COLOR` | `1`, para os logs manterem as cores (a não ser que você defina `NO_COLOR`). |

Por exemplo, com mais de um aparelho, este comando de build sempre usa o aparelho que você passou no `--device`, sem escrever duas vezes:

```js
android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager --deviceId "$SURICATO_HOST_DEVICE"' }
```

Quando a mesma variável existe em mais de um lugar, a última ganha: o seu shell, depois estas variáveis, depois o `host.envFile`, depois o seu `env`.

### O que o host não herda

Quando você roda o suricato-host pelo seu gerenciador (`npm run host`, `yarn host`), esse gerenciador adiciona variáveis feitas para o **seu** projeto: `npm_*`, `INIT_CWD`, o seu `node_modules/.bin` no `PATH` e, com o Plug'n'Play do Yarn, o carregador dele no `NODE_OPTIONS`. Se o host enxergasse isso, ele poderia rodar as ferramentas do seu mini app ou quebrar (um carregador PnP de outro projeto quebra a resolução de módulos).

Por isso o `install`, o `start` e o `run` do host recebem o seu ambiente **sem** essas entradas. O `start` do seu mini app continua com elas, porque elas são dele.

## Problemas comuns

<details>
<summary><b>A porta 8081 já está em uso</b></summary>

Outro bundler ainda está rodando (talvez num terminal esquecido). O `lsof -i :8081` mostra qual. Encerre e rode de novo. O próprio `suricato-host` sempre libera as portas no Ctrl+C.
</details>

<details>
<summary><b>O app abre em branco, fica em "Bundling… 9%" ou mostra "Unable to load script"</b></summary>

O app pediu o bundle enquanto o dev server ainda compilava pela primeira vez. A etapa de warm-up evita isso. Confira se o `host.warmup` aponta para o bundle de entrada (o padrão é o do React Native: `/index.bundle?platform={platform}&dev=true`). Se o warm-up mostrar um aviso, corrija o caminho. Para destravar uma sessão que já travou, recarregue com `R` `R`.

No Android 17 (API 37) ou mais novo, "Unable to load script" também pode ser a falta da permissão de rede local. O suricato-host concede a permissão quando o app pede ([detalhes](#a-permissão-de-rede-local-android-17)); se ele mostrou um aviso em vez disso, aceite o aviso no aparelho.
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

<a id="um-arquivo-salvo-não-chega-ao-app"></a>
<details>
<summary><b>Salvei um arquivo do mini app e o app não mudou</b></summary>

Isto vale para o Re.Pack. O container do mini app tem o próprio cliente de Fast Refresh, ligado na `miniApp.port`, e não na porta do host. Procure por ele nos logs do app: aperte `j` e mostre o nível Verbose no console, ou rode `adb logcat -s ReactNativeJS`. Com tudo certo, aparecem duas conexões:

```
[HMRClient] Connecting... { url: 'ws://localhost:8081/__hmr' }
[HMRClient] Connecting... { url: 'ws://localhost:9001/__hmr' }
```

**Nenhuma aparece, ou elas fecharam.** O app já estava aberto quando você rodou o suricato-host de novo e continua com o JavaScript antigo. Aperte `r`.

**Só aparece a porta do host.** O cliente não entrou no seu container. No `rspack.config.mjs` do mini app, confira se:

- `new Repack.RepackPlugin()` está nos `plugins`;
- o plugin de federação está direto em `plugins`, tem `exposes` e o nome da classe começa com `ModuleFederationPlugin`, como `Repack.plugins.ModuleFederationPluginV2`;
- `devServer.hot` não é `false`, e o `mode` não está fixo em `production`;
- o Re.Pack é recente o bastante. A versão que conferimos é a 5.4.6.

Confira também se o host carrega o seu container do localhost, e não um publicado ([como](#dizendo-ao-host-para-carregar-o-seu-mini-app-env)).

**A conexão do mini app está com a porta errada.** O cliente usa a porta da config do dev server. Passe a porta no script de start (`react-native start --port 9001`) ou em `devServer.port`.

**A conexão do mini app falha.** O aparelho não alcança a porta. No Android, rode `adb reverse tcp:9001 tcp:9001`.

**As duas conectam, mas a tela não muda.** Compare o `output.uniqueName` do host e o do mini app. Eles têm que ser diferentes: o React Refresh e os hot updates usam esse nome para distinguir um bundle do outro.

**O app inteiro recarrega toda vez.** O arquivo exporta algo que não é componente. É o comportamento normal do Fast Refresh.

Se não der para corrigir agora, ligue o [live reload](#live-reload).
</details>

<details>
<summary><b>Os atalhos de teclado do dev server não funcionam</b></summary>

Os servidores rodam em segundo plano com a saída canalizada, então os atalhos deles ficam desligados. O suricato-host responde ao `r` (recarregar), ao `j` (React Native DevTools) e ao `Ctrl+C`. Para o resto, use o menu de dev no aparelho.
</details>

<details>
<summary><b>No compatible app is connected to the host</b></summary>

O React Native DevTools precisa de um app conectado ao dev server do host. Abra uma build de debug do app, confira se ela alcança a porta do host (no Android, `adb reverse tcp:8081 tcp:8081`) e aperte `j` de novo. Um host que não é um dev server do React Native dá a mesma resposta, porque não tem o endpoint.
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
Deve funcionar, mas por enquanto só o Linux roda os testes completos no CI (o macOS é testado localmente antes de cada versão).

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
