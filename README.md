# MaXXXinema

Aplicação Java para organizar uma coleção de filmes, séries e documentários e registrar o que já foi assistido. A interface web usa Bootstrap 5, possui temas escuro e claro e mantém a persistência em PostgreSQL via JDBC puro.

## Prévia

<p align="center">
  <img src="docs/images/preview.gif" alt="Demonstração do MaXXXinema: coleção, busca no TMDB, temas claro e escuro e histórico" width="820">
</p>

## Funcionalidades

- Cadastro, edição, consulta e exclusão de filmes, séries e documentários.
- Busca na coleção e filtro inclusivo entre anos de lançamento, com ordenação dos mais recentes para os mais antigos e opção de inverter.
- Filtros e busca da coleção por diretor e gênero; playlists manuais ou dinâmicas por diretor, gênero ou ano de lançamento.
- Cartões do painel para abrir a coleção completa, filmes, séries e histórico de assistidos.
- Busca TMDB por tipo, com pôsteres, sinopses e opção de importar títulos.
- Correção de pôster de título existente pela busca TMDB, sem digitar uma URL manualmente.
- Registro de sessões com data, nota e comentário; busca por título e filtro entre anos assistidos.
- Histórico ordenado do mais recente para o mais antigo, com pôsteres e dados de cada sessão.
- Ranking dos títulos mais assistidos.
- Tema claro/escuro responsivo.

## Requisitos

- JDK 21
- Maven
- PostgreSQL
- Chave da API TMDB para busca online e preenchimento de pôsteres

As tabelas `titles` e `watched_titles` precisam existir no banco. Aplique uma vez, em ordem, as migrações em `src/main/resources/db/migration` (incluindo as tabelas necessárias para pôsteres e playlists). Para bancos que já aplicaram a migração de playlists, aplique também `003_add_release_year_playlist_filter.sql` para habilitar o critério por ano.

Configure as variáveis de ambiente no terminal antes de iniciar. Exemplo no PowerShell:

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/maxxxinema"
$env:DB_USER = "seu_usuario"
$env:DB_PASSWORD = "sua_senha"
$env:TMDB_KEY = "sua_chave_tmdb"
```

Não coloque credenciais no código nem as envie ao repositório.

## Executar

Na raiz do projeto:

```powershell
mvn clean compile exec:java
```

Abra [http://localhost:8080](http://localhost:8080) no navegador. O servidor web usa o `HttpServer` do JDK; o projeto não usa Spring nem ORM.

## Tecnologias

- Java 21 e Maven
- PostgreSQL com JDBC
- `com.sun.net.httpserver.HttpServer`
- HTML, CSS, JavaScript vanilla e Bootstrap 5
- TMDB para descoberta e pôsteres

Consulte a [especificação do front end](docs/specs/frontend.md) para os requisitos funcionais, o contrato da API e as orientações para continuidade do desenvolvimento.
