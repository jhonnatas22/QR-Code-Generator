# Publicar na Vercel

A Vercel hospeda o site e a API, mas **não tem MySQL**. Você precisa de um banco MySQL na nuvem.

## 1. Crie um MySQL na nuvem (escolha um)
- **TiDB Cloud Starter** (tem plano gratuito, compatível com MySQL)
- **Aiven**, **Railway** ou **PlanetScale**

Anote: host, porta, usuário, senha e nome do banco. Crie o banco (ex.: `qrcode_generator`) se o provedor não criar um.

## 2. Crie as tabelas (opcional, mas recomendado)
No seu computador, edite o `.env` com os dados do banco da nuvem e `DB_SSL=true`, depois:

    npm install
    npm run setup

(Se pular, as tabelas são criadas automaticamente no primeiro acesso.)

## 3. Envie o projeto
**Pelo GitHub:** suba esta pasta para um repositório (o `.gitignore` já protege o `.env`), entre em vercel.com → **Add New → Project** → importe o repositório. Deixe os campos padrão: o `vercel.json` já configura tudo.

**Pelo terminal:**

    npm i -g vercel
    vercel
    vercel --prod

## 4. Variáveis de ambiente
Em **Project → Settings → Environment Variables** (marque Production, Preview e Development):

| Nome | Valor |
|---|---|
| `DB_HOST` | host do banco |
| `DB_PORT` | porta (normalmente 3306 ou 4000) |
| `DB_USER` | usuário |
| `DB_PASSWORD` | senha |
| `DB_NAME` | nome do banco |
| `DB_SSL` | `true` |
| `JWT_SECRET` | texto aleatório com 32+ caracteres |
| `ENCRYPTION_KEY` | outro texto aleatório com 32+ caracteres |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` |
| `NODE_ENV` | `production` |

Gere os segredos com: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

Depois de salvar as variáveis, faça um novo deploy (**Deployments → ⋯ → Redeploy**).

## Avisos
- **Guarde a `ENCRYPTION_KEY`.** Se mudar, o histórico salvo não pode mais ser lido.
- O limite de tentativas de login é por instância da função; em serverless ele é mais fraco. Para proteção forte, ative o **Vercel Firewall** (rate limiting) no painel.
- O banco precisa aceitar conexões da internet (a Vercel não tem IP fixo no plano gratuito).
- Verifique o site com `https://SEU-SITE.vercel.app/api/health` — deve responder `{"status":"ok"}`.
