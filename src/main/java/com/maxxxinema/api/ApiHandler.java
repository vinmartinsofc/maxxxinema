package com.maxxxinema.api;

import com.maxxxinema.model.Documentary;
import com.maxxxinema.model.Movie;
import com.maxxxinema.model.Playlist;
import com.maxxxinema.model.Series;
import com.maxxxinema.model.Title;
import com.maxxxinema.model.TmdbResult;
import com.maxxxinema.model.WatchedTitle;
import com.maxxxinema.repository.PlaylistRepository;
import com.maxxxinema.repository.TitleRepository;
import com.maxxxinema.repository.WatchedTitleRepository;
import com.maxxxinema.service.TitleService;
import com.maxxxinema.service.WatchedService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class ApiHandler implements HttpHandler {
    private final TitleRepository titleRepository = new TitleRepository();
    private final PlaylistRepository playlistRepository = new PlaylistRepository();
    private final WatchedTitleRepository watchedRepository = new WatchedTitleRepository();
    private final TitleService titleService = new TitleService();
    private final WatchedService watchedService = new WatchedService();

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try {
            route(exchange);
        } catch (ApiException exception) {
            sendJson(exchange, exception.status, new JSONObject().put("message", exception.getMessage()));
        } catch (JSONException | NumberFormatException | DateTimeParseException exception) {
            sendJson(exchange, 400, new JSONObject().put("message", "Requisição inválida."));
        } catch (Exception exception) {
            Throwable rootCause = exception;
            while (rootCause.getCause() != null) rootCause = rootCause.getCause();
            System.err.println("API request failed: " + rootCause.getMessage());
            String message = rootCause instanceof SQLException
                    ? "Falha ao acessar PostgreSQL. Confira o driver JDBC e DB_URL, DB_USER e DB_PASSWORD."
                    : "Erro interno da API.";
            sendJson(exchange, 500, new JSONObject().put("message", message));
        } finally {
            exchange.close();
        }
    }

    private void route(HttpExchange exchange) throws IOException {
        String method = exchange.getRequestMethod();
        String path = exchange.getRequestURI().getPath();

        if (path.equals("/api/titles")) {
            routeTitles(exchange, method);
        } else if (path.equals("/api/titles/search") && method.equals("GET")) {
            String query = queryParameters(exchange).get("query");
            if (query == null) throw new ApiException(400, "Informe o termo da busca.");
            sendJson(exchange, 200, titlesJson(titleRepository.searchByName(query)));
        } else if (path.equals("/api/playlists")) {
            routePlaylists(exchange, method);
        } else if (path.startsWith("/api/playlists/")) {
            routePlaylistById(exchange, method, path.substring("/api/playlists/".length()));
        } else if (path.startsWith("/api/titles/")) {
            routeTitleById(exchange, method, path.substring("/api/titles/".length()));
        } else if (path.equals("/api/watched")) {
            routeWatched(exchange, method);
        } else if (path.startsWith("/api/watched/")) {
            routeWatchedById(exchange, method, path.substring("/api/watched/".length()));
        } else if (path.equals("/api/tmdb/search") && method.equals("GET")) {
            searchTmdb(exchange);
        } else if (path.equals("/api/tmdb/import") && method.equals("POST")) {
            importTmdb(exchange);
        } else {
            throw new ApiException(404, "Rota não encontrada.");
        }
    }

    private void routePlaylists(HttpExchange exchange, String method) throws IOException {
        if (method.equals("GET")) {
            JSONArray json = new JSONArray();
            for (Playlist playlist : playlistRepository.getAll()) json.put(playlistJson(playlist));
            sendJson(exchange, 200, json);
        } else if (method.equals("POST")) {
            JSONObject payload = readJson(exchange);
            String name = payload.optString("name", "").trim();
            String type = payload.optString("type", "").trim().toUpperCase(Locale.ROOT);
            String filterField = payload.optString("filterField", "").trim().toUpperCase(Locale.ROOT);
            String filterValue = payload.optString("filterValue", "").trim();
            if (name.isEmpty() || name.length() > 120) {
                throw new ApiException(400, "Informe um nome de playlist com até 120 caracteres.");
            }
            if (!type.equals("MANUAL") && !type.equals("RULE")) {
                throw new ApiException(400, "Tipo de playlist inválido.");
            }
            if (type.equals("RULE")) {
                if (!filterField.equals("DIRECTOR") && !filterField.equals("GENRE") && !filterField.equals("YEAR")) {
                    throw new ApiException(400, "A regra deve filtrar por diretor, gênero ou ano de lançamento.");
                }
                if (filterValue.isEmpty() || filterValue.length() > 120) {
                    throw new ApiException(400, "Informe um valor para a regra com até 120 caracteres.");
                }
                if (filterField.equals("YEAR") && !filterValue.matches("\\d{4}")) {
                    throw new ApiException(400, "Informe o ano de lançamento com quatro dígitos.");
                }
            } else {
                filterField = null;
                filterValue = null;
            }
            Playlist playlist = playlistRepository.save(new Playlist(name, type, filterField, filterValue));
            sendJson(exchange, 201, playlistJson(playlist));
        } else {
            throw new ApiException(405, "Método não permitido.");
        }
    }

    private void routePlaylistById(HttpExchange exchange, String method, String path) throws IOException {
        String[] parts = path.split("/");
        int id = parseId(parts[0]);
        Playlist playlist = playlistRepository.getById(id);
        if (playlist == null) throw new ApiException(404, "Playlist não encontrada.");

        if (parts.length == 1 && method.equals("DELETE")) {
            playlistRepository.delete(id);
            sendEmpty(exchange, 204);
        } else if (parts.length == 2 && parts[1].equals("titles") && method.equals("POST")) {
            if (!playlist.getType().equals("MANUAL")) {
                throw new ApiException(400, "Playlists por regra não aceitam títulos manuais.");
            }
            int titleId = readJson(exchange).getInt("titleId");
            requireTitle(titleId);
            playlistRepository.addTitle(id, titleId);
            sendEmpty(exchange, 204);
        } else if (parts.length == 3 && parts[1].equals("titles") && method.equals("DELETE")) {
            if (!playlist.getType().equals("MANUAL")) {
                throw new ApiException(400, "Playlists por regra não aceitam remoções manuais.");
            }
            if (!playlistRepository.removeTitle(id, parseId(parts[2]))) {
                throw new ApiException(404, "Título não encontrado nesta playlist.");
            }
            sendEmpty(exchange, 204);
        } else {
            throw new ApiException(405, "Método não permitido.");
        }
    }

    private void routeTitles(HttpExchange exchange, String method) throws IOException {
        if (method.equals("GET")) {
            boolean byYear = Boolean.parseBoolean(queryParameters(exchange).getOrDefault("byYear", "false"));
            List<Title> titles = byYear ? titleRepository.getAllByReleaseYear() : titleRepository.getAll();
            sendJson(exchange, 200, titlesJson(titles));
        } else if (method.equals("POST")) {
            Title title = parseTitle(readJson(exchange));
            if (!titleService.save(title)) throw new ApiException(500, "Não foi possível salvar o título.");
            sendJson(exchange, 201, titleJson(title));
        } else {
            throw new ApiException(405, "Método não permitido.");
        }
    }

    private void routeTitleById(HttpExchange exchange, String method, String rawId) throws IOException {
        int id = parseId(rawId);
        if (method.equals("GET")) {
            sendJson(exchange, 200, titleJson(requireTitle(id)));
        } else if (method.equals("PUT")) {
            Title existing = requireTitle(id);
            JSONObject payload = readJson(exchange);
            Title updated = parseTitle(payload);
            if (!payload.has("posterPath")) updated.setPosterPath(existing.getPosterPath());
            if (!titleService.update(id, updated)) throw new ApiException(500, "Não foi possível atualizar o título.");
            updated.setId(id);
            sendJson(exchange, 200, titleJson(updated));
        } else if (method.equals("PATCH")) {
            JSONObject payload = readJson(exchange);
            if (!payload.has("posterPath")) throw new ApiException(400, "Informe o novo pôster.");
            String path = posterPath(payload);
            if (path == null) path = "";
            Title title = requireTitle(id);
            titleRepository.updatePosterPath(id, path);
            title.setPosterPath(path);
            sendJson(exchange, 200, titleJson(title));
        } else if (method.equals("DELETE")) {
            requireTitle(id);
            if (!titleService.delete(id)) throw new ApiException(500, "Não foi possível excluir o título.");
            sendEmpty(exchange, 204);
        } else {
            throw new ApiException(405, "Método não permitido.");
        }
    }

    private void routeWatched(HttpExchange exchange, String method) throws IOException {
        if (method.equals("GET")) {
            JSONArray result = new JSONArray();
            Map<Integer, String> postersByTitleId = new HashMap<>();
            Set<Integer> posterLookups = new HashSet<>();
            for (WatchedTitle watched : watchedRepository.getAll()) {
                int titleId = watched.getTitleId();
                String posterPath = watched.getPosterPath();
                if (posterPath == null) {
                    if (posterLookups.add(titleId)) {
                        posterPath = titleService.findPosterPath(watched.getTitleName());
                        if (posterPath != null) titleRepository.updatePosterPath(titleId, posterPath);
                        postersByTitleId.put(titleId, posterPath);
                    } else {
                        posterPath = postersByTitleId.get(titleId);
                    }
                    watched.setPosterPath(posterPath);
                } else {
                    postersByTitleId.putIfAbsent(titleId, posterPath);
                    posterLookups.add(titleId);
                }
                result.put(watchedJson(watched));
            }
            sendJson(exchange, 200, result);
        } else if (method.equals("POST")) {
            JSONObject payload = readJson(exchange);
            int titleId = payload.getInt("titleId");
            LocalDate watchedDate = LocalDate.parse(payload.getString("watchedDate"));
            double rating = payload.getDouble("rating");
            if (rating < 0 || rating > 10) throw new ApiException(400, "A nota deve estar entre 0 e 10.");
            requireTitle(titleId);
            if (!watchedService.save(titleId, watchedDate, rating, payload.optString("comment", ""))) {
                throw new ApiException(500, "Não foi possível salvar o registro.");
            }
            sendEmpty(exchange, 201);
        } else {
            throw new ApiException(405, "Método não permitido.");
        }
    }

    private void routeWatchedById(HttpExchange exchange, String method, String rawId) throws IOException {
        if (!method.equals("DELETE")) throw new ApiException(405, "Método não permitido.");
        if (!watchedRepository.delete(parseId(rawId))) throw new ApiException(404, "Registro não encontrado.");
        sendEmpty(exchange, 204);
    }

    private void searchTmdb(HttpExchange exchange) throws IOException {
        var parameters = queryParameters(exchange);
        String query = parameters.getOrDefault("query", "").trim();
        String type = parameters.getOrDefault("type", "all").toLowerCase(Locale.ROOT);
        if (query.isEmpty()) throw new ApiException(400, "Digite um título para buscar.");
        List<TmdbResult> results = switch (type) {
            case "all" -> titleService.searchOnlineAll(query);
            case "movies" -> titleService.searchOnlineMovies(query);
            case "series" -> titleService.searchOnlineTV(query);
            case "documentaries" -> titleService.searchOnlineDocumentaries(query);
            default -> throw new ApiException(400, "Filtro de busca inválido.");
        };
        JSONArray json = new JSONArray();
        for (TmdbResult result : results) json.put(tmdbJson(result));
        sendJson(exchange, 200, json);
    }

    private void importTmdb(HttpExchange exchange) throws IOException {
        JSONObject payload = readJson(exchange);
        TmdbResult result = new TmdbResult();
        result.setId(payload.getInt("id"));
        result.setTitle(nullableString(payload, "title"));
        result.setName(nullableString(payload, "name"));
        result.setReleaseDate(nullableString(payload, "releaseDate"));
        result.setOverview(nullableString(payload, "overview"));
        result.setVoteAverage(payload.optDouble("voteAverage", 0));
        result.setPosterPath(nullableString(payload, "posterPath"));
        result.setMediaType(nullableString(payload, "mediaType"));
        result.setCreator(nullableString(payload, "creator"));
        result.setDuration(payload.optInt("duration", 0));
        result.setDirector(nullableString(payload, "director"));
        result.setGenres(nullableString(payload, "genres"));
        result.setCountry(nullableString(payload, "country"));
        if (result.getDisplayName() == null || result.getDisplayName().isBlank()) {
            throw new ApiException(400, "Resultado TMDB inválido.");
        }
        if (!titleService.importFromTmdb(result)) throw new ApiException(500, "Não foi possível importar o título.");
        sendEmpty(exchange, 201);
    }

    private Title requireTitle(int id) {
        Title title = titleRepository.getById(id);
        if (title == null) throw new ApiException(404, "Título não encontrado.");
        return title;
    }

    private Title parseTitle(JSONObject payload) {
        String name = payload.optString("name", "").trim();
        String genre = payload.optString("genre", "").trim();
        String category = payload.optString("category", "").toUpperCase(Locale.ROOT);
        int releaseDate = payload.getInt("releaseDate");
        if (name.isEmpty() || genre.isEmpty() || releaseDate < 0) {
            throw new ApiException(400, "Preencha nome, ano e gênero.");
        }
        Title title = switch (category) {
            case "MOVIE" -> new Movie(name, releaseDate, category, genre,
                    valueOr(payload.optString("director", ""), "Não informado"),
                    positiveDuration(payload.optInt("duration", 120), 120));
            case "SERIES" -> new Series(name, releaseDate, category, genre,
                    valueOr(payload.optString("creator", ""), "Não informado"),
                    payload.optBoolean("newSeasons", false));
            case "DOCUMENTARY" -> new Documentary(name, releaseDate, category, genre,
                    valueOr(payload.optString("creator", ""), "Não informado"),
                    positiveDuration(payload.optInt("duration", 90), 90));
            default -> throw new ApiException(400, "Tipo de título inválido.");
        };
        title.setPosterPath(posterPath(payload));
        return title;
    }

    private static String posterPath(JSONObject payload) {
        if (!payload.has("posterPath")) return null;
        String path = payload.optString("posterPath", "").trim();
        if (path.isEmpty()) return "";

        try {
            URI uri = URI.create(path);
            String scheme = uri.getScheme();
            if (uri.getHost() == null || (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException exception) {
            throw new ApiException(400, "Informe uma URL HTTP ou HTTPS válida para o pôster.");
        }
        return path;
    }

    private JSONObject readJson(HttpExchange exchange) throws IOException {
        String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        if (body.isBlank()) throw new ApiException(400, "Corpo da requisição vazio.");
        return new JSONObject(body);
    }

    private static int parseId(String rawId) {
        try {
            int id = Integer.parseInt(rawId);
            if (id < 1) throw new NumberFormatException();
            return id;
        } catch (NumberFormatException exception) {
            throw new ApiException(400, "ID inválido.");
        }
    }

    private static java.util.Map<String, String> queryParameters(HttpExchange exchange) {
        java.util.Map<String, String> parameters = new java.util.HashMap<>();
        String query = exchange.getRequestURI().getRawQuery();
        if (query == null) return parameters;
        for (String part : query.split("&")) {
            String[] pair = part.split("=", 2);
            String key = URLDecoder.decode(pair[0], StandardCharsets.UTF_8);
            String value = pair.length > 1 ? URLDecoder.decode(pair[1], StandardCharsets.UTF_8) : "";
            parameters.put(key, value);
        }
        return parameters;
    }

    private static String nullableString(JSONObject json, String key) {
        return json.has(key) && !json.isNull(key) ? json.getString(key) : null;
    }

    private static String valueOr(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private static int positiveDuration(int duration, int fallback) {
        return duration < 1 ? fallback : duration;
    }

    private static JSONArray titlesJson(List<Title> titles) {
        JSONArray json = new JSONArray();
        for (Title title : titles) json.put(titleJson(title));
        return json;
    }

    private static JSONObject titleJson(Title title) {
        JSONObject json = new JSONObject()
                .put("id", title.getId())
                .put("name", title.getName())
                .put("releaseDate", title.getReleaseDate())
                .put("category", categoryOf(title))
                .put("genre", title.getGenre())
                .put("duration", title.getDuration())
                .put("posterPath", title.getPosterPath());
        if (title instanceof Movie movie) json.put("director", movie.getDirector());
        if (title instanceof Series series) {
            json.put("creator", series.getCreator());
            json.put("newSeasons", series.isNewSeasons());
        }
        if (title instanceof Documentary documentary) json.put("creator", documentary.getCreator());
        return json;
    }

    private static JSONObject playlistJson(Playlist playlist) {
        JSONArray titleIds = new JSONArray();
        for (int titleId : playlist.getTitleIds()) titleIds.put(titleId);
        return new JSONObject()
                .put("id", playlist.getId())
                .put("name", playlist.getName())
                .put("type", playlist.getType())
                .put("filterField", playlist.getFilterField())
                .put("filterValue", playlist.getFilterValue())
                .put("titleIds", titleIds);
    }

    private static String categoryOf(Title title) {
        if (title instanceof Series) return "SERIES";
        if (title instanceof Documentary) return "DOCUMENTARY";
        return "MOVIE";
    }

    private static JSONObject watchedJson(WatchedTitle watched) {
        return new JSONObject()
                .put("id", watched.getId())
                .put("titleId", watched.getTitleId())
                .put("titleName", watched.getTitleName())
                .put("watchedDate", watched.getWatchedDate().toString())
                .put("rating", watched.getRating())
                .put("comment", watched.getComment())
                .put("posterPath", watched.getPosterPath());
    }

    private static JSONObject tmdbJson(TmdbResult result) {
        return new JSONObject()
                .put("id", result.getId())
                .put("title", result.getTitle())
                .put("name", result.getName())
                .put("displayName", result.getDisplayName())
                .put("releaseDate", result.getReleaseDate())
                .put("overview", result.getOverview())
                .put("voteAverage", result.getVoteAverage())
                .put("posterPath", result.getPosterPath())
                .put("mediaType", result.getMediaType())
                .put("creator", result.getCreator())
                .put("duration", result.getDuration())
                .put("director", result.getDirector())
                .put("genres", result.getGenres())
                .put("country", result.getCountry());
    }

    private static void sendJson(HttpExchange exchange, int status, JSONObject json) throws IOException {
        sendJsonBytes(exchange, status, json.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static void sendJson(HttpExchange exchange, int status, JSONArray json) throws IOException {
        sendJsonBytes(exchange, status, json.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static void sendJsonBytes(HttpExchange exchange, int status, byte[] body) throws IOException {
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.sendResponseHeaders(status, body.length);
        exchange.getResponseBody().write(body);
    }

    private static void sendEmpty(HttpExchange exchange, int status) throws IOException {
        exchange.sendResponseHeaders(status, -1);
    }

    private static final class ApiException extends RuntimeException {
        private final int status;

        private ApiException(int status, String message) {
            super(message);
            this.status = status;
        }
    }
}
