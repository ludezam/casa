# Energia em Casa

PWA para registrar leituras semanais do medidor, calcular o consumo entre leituras e acompanhar o histórico. O app separa o consumo físico (kWh medidos) da cobrança e dos créditos da Flora Energia.

## Abrir no Windows

Abra o site no Microsoft Edge ou Google Chrome no Windows. Clique em **Criar arquivo** e escolha a pasta do OneDrive no computador (por exemplo, `OneDrive\Documentos`). O app cria `consumo-de-energia.csv` nessa pasta e grava nele quando você adiciona ou exclui uma leitura. Use o botão flutuante **＋ Registrar** para abrir o formulário de nova leitura. O OneDrive sincroniza o arquivo normalmente. Na próxima vez, clique em **Abrir arquivo** e escolha o mesmo CSV; se o navegador mantiver a permissão, o app também o reabre automaticamente.

No celular, abra esse CSV pelo app do OneDrive ou Excel, conectado à mesma conta, para consultar as leituras. O navegador do celular não carrega automaticamente o CSV no painel do site; o painel com gráficos usa os dados do navegador em que o arquivo foi aberto.

O acesso direto ao arquivo funciona no Edge e Chrome para computador quando o site está em HTTPS (como no GitHub Pages) ou em `localhost`. Na primeira vez, autorize o navegador a ler e gravar o CSV. O app guarda a permissão no navegador; caso ela expire, basta abrir o arquivo de novo.

Se o navegador não oferecer seleção de arquivos com gravação, **Abrir arquivo** importa uma cópia e **Exportar CSV** baixa uma versão atualizada. Nesse modo, salve o arquivo baixado manualmente na pasta do OneDrive.

Sem arquivo escolhido, as leituras ficam apenas no armazenamento local do navegador. Escolher um CSV não envia seu conteúdo ao site nem ao GitHub. Guarde o CSV em local privado no OneDrive; não crie um link público para esses dados.

Para testar localmente, rode `py -m http.server 8000` nesta pasta e abra `http://localhost:8000`. Você também pode instalar o site como aplicativo pelo menu do Edge/Chrome.

## Dados e cálculos

- Cada registro guarda a data, a leitura acumulada em kWh e uma observação opcional.
- O consumo de um intervalo é a diferença entre duas leituras consecutivas. O cartão de média converte os intervalos para uma média equivalente de 7 dias.
- A média diária usa a diferença entre as duas leituras mais recentes dividida pelos dias entre elas.
- Em **Últimos 30 dias**, o consumo aparece como medido quando há leituras exatamente na data inicial e na data atual. Caso contrário, o app projeta 30 dias usando a média diária recente e identifica o valor como projeção.
- O primeiro registro não produz consumo, pois ainda não há leitura anterior para comparação.
- A interface não estima valores da conta nem créditos da Flora.

## Publicação

O app é estático e pode ser publicado em GitHub Pages. Não coloque leituras reais nem arquivos CSV neste repositório. Cada usuário escolhe o próprio arquivo de dados.
