# Reinos Elementais — versão inicial multiplayer

Jogo 2D top-down para navegador, com suporte a PC e celular.

## Publicação no Render
1. Envie todos os arquivos desta pasta para um repositório GitHub.
2. No Render, crie um **Web Service** e conecte esse repositório.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Escolha um plano que permita serviço web contínuo.

## Persistência
O projeto usa SQLite e salva contas, posição, nível, experiência e moedas. Para que os dados sobrevivam a reinicializações no Render, configure um **Persistent Disk** e defina `DB_PATH` como `/var/data/players.db`, montando o disco em `/var/data`.

## Observações
Esta é uma primeira versão jogável para validar hospedagem e multiplayer. Inclui cadastro/login, movimentação compartilhada, NPCs com textos de missão e chefe compartilhado. O sistema de missões, inventário, raças e poderes ainda precisa ser expandido.
