# QR Code Generator

Sistema web para criar, personalizar, gerenciar e baixar QR Codes.
Node.js + Express + MySQL no backend; HTML, CSS, JavaScript e Bootstrap 5 no frontend.

## Como executar (Windows, macOS ou Linux)

**Você precisa de:**
- [Node.js](https://nodejs.org) 20.6 ou mais novo (recomendado: a versão LTS)
- MySQL 8 ou MariaDB ligado (o MySQL do XAMPP, que é MariaDB, também deve servir)

**Passo a passo** (no terminal, dentro da pasta do projeto):

```bash
npm install          # 1. instala as dependências (precisa de internet)
npm run setup        # 2. cria o arquivo .env, o banco e as tabelas
npm start            # 3. inicia o sistema
```

Abra **http://localhost:3000**.

Se o passo 2 mostrar "Access denied", abra o arquivo `.env`, preencha `DB_USER` e `DB_PASSWORD`
com os dados do seu MySQL e execute `npm run setup` de novo.
(No XAMPP o usuário costuma ser `root` com senha vazia.)

Não há usuário padrão: crie a sua conta em **Entrar → Criar conta**.

### Alternativa com Docker

Crie um arquivo `.env` com três linhas (use valores longos e aleatórios nas duas últimas):

```
DB_PASSWORD=uma-senha-para-o-mysql
JWT_SECRET=cole-aqui-pelo-menos-32-caracteres-aleatorios
ENCRYPTION_KEY=cole-aqui-outros-32-caracteres-aleatorios
```

Depois: `docker compose up --build`

## Funcionalidades

| Área | O que faz |
|---|---|
| Tipos | URL, texto, Wi-Fi, telefone, WhatsApp, e-mail, localização, vCard, SMS |
| Personalização | cores, gradiente, 6 estilos de pontos, 4 molduras e 4 centros de canto, logotipo, 6 modelos, correção de erros, prévia em tempo real |
| Saída | PNG, SVG, PDF (vetorial), copiar, compartilhar, imprimir |
| Histórico | salvar, pesquisar por nome, filtrar por categoria, ordenar, editar, baixar, excluir |
| Conta | cadastro, login, perfil, preferências, trocar senha, sair de todos os dispositivos, exportar dados, excluir conta |
| Sem conta | gera, personaliza e baixa normalmente; só o histórico exige login |

Antes de liberar o download, o QR Code é lido por um decodificador no próprio navegador e o texto
é comparado com o original. Se um visual ficar ilegível (por exemplo, texto muito longo com logotipo
grande), o sistema avisa e bloqueia o download. Mesmo assim, teste com o celular antes de imprimir em quantidade.

## Segurança

- Senhas com bcrypt; sessão em cookie `HttpOnly` + `SameSite=Strict`.
- Conteúdo dos QR Codes salvos cifrado no banco com AES-256-GCM (nome, tipo e design, incluindo o logotipo, não são cifrados).
- Consultas parametrizadas; cada usuário só acessa os próprios registros.
- Validação no navegador e no servidor, proteção CSRF, limite de tentativas de login, cabeçalhos com Helmet (CSP).

**Guarde o arquivo `.env`.** Sem a `ENCRYPTION_KEY` original o histórico não pode ser lido.

## Publicar na internet

1. Use HTTPS e defina `NODE_ENV=production`, `COOKIE_SECURE=true` e, atrás de proxy, `TRUST_PROXY=1`.
2. Crie um usuário MySQL próprio para o sistema (não use `root`).
3. Copiar imagem, compartilhar e "usar minha localização" exigem HTTPS (ou `localhost`).
   Ao abrir por um IP da rede local em HTTP, esses recursos não funcionam.

## Estrutura

```
server/            API Express (rotas, autenticação, criptografia, erros)
database/          schema.sql
scripts/setup.js   configuração inicial
public/            interface
  js/views/        páginas (início, criação, histórico, configurações, login)
  js/qr/           desenho do QR Code e exportação
  js/shared/       validação usada pelo navegador e pelo servidor
tests/             testes automatizados
```

## API

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/logout` · GET `/api/auth/me` | autenticação |
| GET/POST | `/api/qrcodes` | listar (`search`, `type`, `sort`, `page`) e criar |
| GET/PUT/DELETE | `/api/qrcodes/:id` | consultar, editar, excluir |
| PUT | `/api/account/profile`, `/preferences`, `/password` | conta |
| POST/GET/DELETE | `/api/account/logout-all`, `/export`, `/api/account` | sessões, exportação, exclusão |

Requisições que alteram dados precisam do cabeçalho `X-Requested-With: qr-app`.

## Testes

```bash
npm test
```

Os testes usam o banco do `.env` e apagam apenas as contas que eles mesmos criam.

## Limitações conhecidas

- Não há "esqueci minha senha" nem confirmação de e-mail (exigem um servidor de e-mail).
- Os QR Codes são estáticos: o conteúdo fica gravado na imagem. Editar um item do histórico
  gera uma nova imagem; as já impressas continuam com o conteúdo antigo. Não há contagem de acessos.
- O título no PDF não exibe emojis nem alfabetos não latinos (o QR Code em si aceita).
- Onde o navegador não compartilha arquivos, o botão Compartilhar copia ou baixa a imagem.
- Limite de 500 QR Codes salvos por conta.
