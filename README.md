# Anônimo Chat

Chat anônimo estilo Omegle: cadastro/login e pareamento aleatório 1-a-1 com
mensagens em tempo real. Roda 100% grátis (Firebase Spark + GitHub + Vercel).

## O que foi corrigido nesta versão

- `js/firebaseConfig.js` estava sem a configuração real do Firebase (faltava
  `initializeApp`), o que quebrava login e cadastro. Corrigido — agora só
  falta colar suas credenciais.
- `js/auth.js` e o antigo `firebaseConfig.js` usavam bancos diferentes
  (Firestore vs Realtime Database). Unificado em **Firestore**.
- `index.html` carregava `js/chat.js`, que não existia. Criado com fila,
  pareamento e mensagens em tempo real.

## 1. Configurar o Firebase (grátis, plano Spark)

1. Acesse https://console.firebase.google.com
2. Se ainda tiver o projeto antigo: abra-o. Se não tiver mais acesso, crie um
   novo projeto (gratuito, sem cartão de crédito).
3. **Authentication** → Sign-in method → ative **E-mail/senha**.
4. **Firestore Database** → Criar banco de dados → modo produção → escolha a
   região (ex: `southamerica-east1` para ficar perto do Brasil).
5. Em **Firestore Database → Regras**, cole o conteúdo de `firestore.rules`
   deste projeto e publique.
6. Vá em **Configurações do projeto → Geral → Seus apps**. Se não houver um
   app Web, clique em "Adicionar app" → Web (ícone `</>`). Copie o objeto
   `firebaseConfig` gerado.
7. Cole esses valores em `js/firebaseConfig.js`, substituindo os placeholders
   `COLE_AQUI_...`.

### Índice composto (Firestore vai pedir na primeira execução)

A fila usa uma consulta com filtro (`salaId == null`) + ordenação
(`entrouEm`), o que exige um índice composto. Na primeira vez que alguém
clicar em "Buscar conversa", o console do navegador vai mostrar um erro com
um link do tipo `https://console.firebase.google.com/.../indexes?create_composite=...`.
Basta abrir esse link e clicar em "Criar índice" — é gratuito e leva
1–2 minutos para ficar pronto.

## 2. Testar localmente

Como os arquivos usam `type="module"`, é preciso servir por HTTP (não vale
abrir o `.html` direto no navegador). Exemplos simples:

```bash
# Python
python3 -m http.server 8000

# ou Node
npx serve .
```

Depois acesse `http://localhost:8000/cadastro.html`.

## 3. Subir para o GitHub (grátis)

```bash
git init
git add .
git commit -m "Chat anônimo: corrige firebaseConfig e adiciona fila/chat"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPO.git
git push -u origin main
```

## 4. Deploy no Vercel (grátis, domínio `.vercel.app` incluso)

1. Acesse https://vercel.com e conecte sua conta do GitHub.
2. "Add New Project" → selecione o repositório.
3. Framework preset: **Other** (é site estático puro, sem build).
4. Root Directory: raiz do repo (onde está o `index.html`).
5. Deploy. Pronto — cada push no `main` gera um novo deploy automático.

Não é necessário configurar variáveis de ambiente: como é um app client-side
puro, a config do Firebase vai direto em `firebaseConfig.js` (isso é normal e
seguro para apps Firebase — a proteção real vem das **regras do Firestore**,
não do sigilo da apiKey).

## Estrutura de dados no Firestore

```
users/{uid}          -> nome, email, emoji, online, criadoEm, ultimoAcesso
fila/{uid}            -> uid, nome, emoji, entrouEm, salaId
salas/{salaId}         -> participantes: [uidA, uidB], ativa, criadaEm
salas/{salaId}/mensagens/{msgId} -> remetente, texto, criadoEm
```

## Próximos passos sugeridos

- Indicador de "digitando..."
- Denunciar/bloquear usuário
- Limite de caracteres e filtro básico de spam
- Cloud Functions para limpar salas antigas automaticamente (isso exige o
  plano Blaze — ainda tem cota gratuita mensal, mas pede cartão cadastrado)
