# LIGHT WARS AR — PvP Laser Tag (Web)

Jogo de **Laser Tag PvP em Realidade Aumentada** 100% gratuito, feito para rodar direto no navegador (**Android Chrome** e **iPhone Safari**), sem servidor pago e sem precisar instalar aplicativo nas lojas.

## Recursos
- **Multiplayer PvP em Tempo Real (100% gratuito):** Salas privadas com código de 4 caracteres, link de convite (`?room=XXXX`), modos **Todos contra Todos (FFA)** e **Times (Alpha vs Bravo)**.
- **Câmera AR Real + Giroscópio (Android e iOS):** Usa a câmera traseira do celular e sensores de orientação (com fluxo oficial de permissão para iOS Safari).
- **Detecção de Alvo no Dispositivo:** Visão computacional local (detecção de cor de camisa calibrável + silhueta/movimento + IA opcional de detecção de pessoa no navegador — nenhum vídeo sai do celular).
- **4 Armas Táticas:** Pulse Rifle, Scatter Shotgun, Rail Sniper (com zoom 2.5x) e Plasma SMG.
- **Equipamentos Táticos:** Flashbang (ofusca inimigos), Escudo (+40) e Resfriamento Rápido.
- **Modo Arena Simulada (Treino / PC):** Permite testar todas as mecânicas mesmo no computador ou sem amigos por perto.

## Como colocar online 100% grátis (com HTTPS para Android e iPhone)
Como câmera e giroscópio no celular exigem **HTTPS**, basta publicar a pasta `light-wars-ar-pvp` em qualquer hospedagem estática gratuita (sem cartão de crédito):

1. **Netlify Drop (10 segundos):** acesse `https://app.netlify.com/drop` e arraste a pasta `light-wars-ar-pvp` (ou o arquivo `index.html`). Você recebe um link `https://...netlify.app` na hora.
2. **GitHub Pages (permanente):** suba os arquivos em um repositório público no GitHub e ative **Settings → Pages → Deploy from branch (`main`)**.
3. **Cloudflare Pages / Vercel:** importe o repositório ou faça upload direto da pasta.
