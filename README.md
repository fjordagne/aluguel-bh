# Aluguel BH fora do Claude: como deixar no ar

O site já vem com os anúncios e as fotos da busca. Ele abre no celular sem conta Claude.
Para as cores, as notas e o ranking ficarem iguais para as duas pessoas, ele usa um banco de dados gratuito do Google, o Firebase (Firestore). Enquanto o banco não estiver ligado, o site funciona, mas cada aparelho guarda as próprias cores.

## 1. Publicar no GitHub Pages

Se o repositório já foi criado para você, pule para o passo 2.

1. No GitHub, crie um repositório **público** (o GitHub Pages grátis só funciona em repositório público). Use um nome discreto.
2. Envie todos os arquivos desta pasta (inclusive a pasta `fotos` e o arquivo `.nojekyll`). Pelo site do GitHub dá para enviar no máximo 100 arquivos por vez, então envie a pasta `fotos` em partes.
3. Em **Settings > Pages**, em "Build and deployment", escolha **Deploy from a branch**, branch **main**, pasta **/ (root)** e clique em **Save**.
4. Em um ou dois minutos o endereço aparece no topo dessa página, no formato `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## 2. Criar o banco de dados (uns 5 minutos)

1. Abra https://console.firebase.google.com e entre com uma conta Google.
2. Clique em **Criar um projeto** (ou "Adicionar projeto"), dê um nome (por exemplo `aluguel-bh`) e pode desligar o Google Analytics. O plano gratuito (Spark) basta; não precisa cadastrar cartão.
3. No menu da esquerda, abra **Criação > Firestore Database** e clique em **Criar banco de dados**. Escolha o local **southamerica-east1 (São Paulo)** e o **modo de produção**.
4. Na aba **Regras**, apague o que estiver lá, cole o conteúdo do arquivo `regras-firestore.txt` deste repositório e clique em **Publicar**.
5. Clique na engrenagem ao lado de "Visão geral do projeto" > **Configurações do projeto**. Em "Seus apps", clique no ícone **</>** (Web), dê um apelido, deixe o Firebase Hosting desmarcado e clique em **Registrar app**.
6. O Firebase mostra um bloco que começa com `const firebaseConfig = {` e termina com `};`. Copie esse bloco inteiro.

## 3. Colar a configuração no site

1. No repositório do GitHub, abra o arquivo `config.js` e clique no lápis (Edit).
2. Cole o bloco copiado entre as linhas `COLE AQUI (começo)` e `COLE AQUI (fim)`, sem mudar mais nada.
3. Clique em **Commit changes**. Em um ou dois minutos o site passa a usar o banco.

Pronto: abra o endereço do site no celular. Se você já tinha marcado cores antes de ligar o banco, elas sobem sozinhas na primeira vez.

## 4. Mandar para a outra pessoa

Mande o endereço do site. No celular, "Adicionar à tela inicial" deixa o site com cara de app.

Importante: **quem tiver o endereço pode ver e editar**. Não há senha. Como o repositório é público, quem achar o repositório também acha o endereço. Guardem o link só entre vocês.

## 5. Anúncios novos da busca automática

A busca de manhã e à noite continua rodando no Claude e, quando acha anúncios novos, manda um arquivo `novos-....json` junto com o aviso.

1. Baixe o arquivo no celular ou no computador.
2. No site, toque em **Importar anúncios novos** e escolha o arquivo (pode escolher vários de uma vez).
3. Os anúncios entram para as duas pessoas, com as fotos. Importar o mesmo arquivo de novo não duplica nada.

## O que muda em relação à versão no Claude

- A busca automática não grava direto no site: os anúncios novos entram pelo botão de importar.
- Fotos de anúncios importados ou adicionados ficam no banco do Firebase; as da busca inicial ficam nos arquivos do site.
- O plano gratuito do Firebase permite por dia 50 mil leituras e 20 mil gravações, o que sobra para duas pessoas.
