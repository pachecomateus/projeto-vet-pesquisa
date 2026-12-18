# Provedores de pesquisa

Os adapters são server-only. Eles retornam somente metadados públicos fornecidos pelas APIs; nenhuma resposta é salva no histórico nesta fase.

## Configuração

- PubMed requer `NCBI_TOOL_NAME` e `NCBI_CONTACT_EMAIL`. `NCBI_API_KEY` é opcional e permanece no servidor.
- OpenAlex funciona sem chave, mas `OPENALEX_API_KEY` é recomendada para usar a cota da aplicação em vez da cota compartilhada por rede.
- Europe PMC não exige chave para o endpoint público usado.
- A consulta original, após apenas remover espaços redundantes, é enviada aos provedores. Não inclua dados pessoais ou dados identificáveis de pacientes.

O cache em memória mantém apenas resultados públicos por cinco minutos e usa uma chave SHA-256; não usa identificador de usuário ou histórico de conversas. Em ambientes serverless, o cache é local à instância. A espera local do PubMed protege uma instância Node contra rajadas, mas uma implantação com múltiplas instâncias deve usar um limitador compartilhado antes de tráfego público.

## BVS-Vet

O plano do MVP pede um link externo, sem presumir uma API estável. O adapter retorna o portal oficial e a consulta em separado para o usuário informar no campo de pesquisa. O código não inventa parâmetros de URL nem faz scraping.

## SciELO ArticleMeta

Não foi ativado um adapter de busca. A documentação/repositórios oficiais do ArticleMeta descrevem recuperação de registros de artigos, periódicos, fascículos e coleções, mas não documentam um endpoint de busca por consulta. As referências oficiais ainda mostram o host `http://articlemeta.scielo.org`; portanto não foi comprovado o requisito de HTTPS do plano. A busca SciELO pode ser reavaliada quando houver endpoint oficial de busca, HTTPS e termos adequados documentados. Até lá, não presumir suporte ou iniciar scraping.
