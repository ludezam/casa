# Energia em Casa

PWA para registrar leituras semanais do medidor, calcular o consumo entre leituras e acompanhar o histórico. O app separa o consumo físico (kWh medidos) da cobrança e dos créditos da Flora Energia.

## Abrir no Windows

Para um primeiro uso local, abra um terminal nesta pasta e rode `py -m http.server 8000`; depois acesse `http://localhost:8000`. Você também pode publicar como GitHub Pages. No Edge/Chrome, use o menu **Instalar este site como aplicativo**. As leituras ficam no armazenamento local do navegador até conectar o OneDrive.

## Ativar a sincronização privada com OneDrive

1. No portal Microsoft Entra, crie um registro de aplicativo para **contas pessoais Microsoft**.
2. Em autenticação, adicione uma plataforma **Single-page application (SPA)**. Inclua os endereços de redirecionamento locais e o endereço do GitHub Pages, por exemplo `http://localhost:8000/` e `https://SEU-USUARIO.github.io/casa/energia/`.
3. Em permissões de API, adicione a permissão delegada do Microsoft Graph `Files.ReadWrite.AppFolder`.
4. Copie o **Application (client) ID** para `config.js`, no campo `microsoftClientId`.
5. Publique o app. Clique em **Conectar OneDrive** e autorize o acesso. O app armazena `consumo-semanal.json` na pasta de aplicativos do seu OneDrive, isolada para este app.

O app usa autenticação delegada no navegador; não há segredo de cliente no código. Os dados permanecem na pasta privada do app no OneDrive e também ficam em cache no navegador usado. Exporte CSV pela tela para manter uma cópia independente.

## Dados e cálculos

- Cada registro guarda a data, a leitura acumulada em kWh e uma observação opcional.
- O consumo de um intervalo é a diferença entre duas leituras consecutivas. O cartão de média converte os intervalos para uma média equivalente de 7 dias.
- O primeiro registro não produz consumo, pois ainda não há leitura anterior para comparação.
- A interface não estima valores da conta nem créditos da Flora.

## Publicação

O app é estático e pode ser publicado em GitHub Pages. Não coloque leituras reais, tokens, senhas ou arquivos de dados neste repositório. `config.js` contém apenas o ID público do aplicativo; os dados do usuário são acessados em tempo de execução após login Microsoft.
