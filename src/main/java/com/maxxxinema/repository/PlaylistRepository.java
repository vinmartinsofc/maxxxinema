package com.maxxxinema.repository;

import com.maxxxinema.model.Playlist;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

public class PlaylistRepository {
    public List<Playlist> getAll() {
        String sql = "SELECT id, name, type, filter_field, filter_value FROM playlists ORDER BY name";
        List<Playlist> playlists = new ArrayList<>();
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet results = statement.executeQuery()) {
            while (results.next()) {
                Playlist playlist = mapRow(results);
                playlist.setTitleIds(getTitleIds(connection, playlist.getId()));
                playlists.add(playlist);
            }
            return playlists;
        } catch (SQLException exception) {
            throw new IllegalStateException("Error fetching playlists.", exception);
        }
    }

    public Playlist save(Playlist playlist) {
        String sql = "INSERT INTO playlists (name, type, filter_field, filter_value) VALUES (?, ?, ?, ?)";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, playlist.getName());
            statement.setString(2, playlist.getType());
            statement.setString(3, playlist.getFilterField());
            statement.setString(4, playlist.getFilterValue());
            statement.executeUpdate();
            try (ResultSet keys = statement.getGeneratedKeys()) {
                if (!keys.next()) throw new SQLException("Playlist ID was not generated.");
                playlist.setId(keys.getInt(1));
            }
            return playlist;
        } catch (SQLException exception) {
            throw new IllegalStateException("Error saving playlist.", exception);
        }
    }

    public Playlist getById(int id) {
        String sql = "SELECT id, name, type, filter_field, filter_value FROM playlists WHERE id = ?";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, id);
            try (ResultSet results = statement.executeQuery()) {
                if (!results.next()) return null;
                Playlist playlist = mapRow(results);
                playlist.setTitleIds(getTitleIds(connection, id));
                return playlist;
            }
        } catch (SQLException exception) {
            throw new IllegalStateException("Error fetching playlist.", exception);
        }
    }

    public boolean delete(int id) {
        String sql = "DELETE FROM playlists WHERE id = ?";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, id);
            return statement.executeUpdate() > 0;
        } catch (SQLException exception) {
            throw new IllegalStateException("Error deleting playlist.", exception);
        }
    }

    public boolean addTitle(int playlistId, int titleId) {
        String sql = "INSERT INTO playlist_titles (playlist_id, title_id) VALUES (?, ?) ON CONFLICT DO NOTHING";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, playlistId);
            statement.setInt(2, titleId);
            statement.executeUpdate();
            return true;
        } catch (SQLException exception) {
            throw new IllegalStateException("Error adding title to playlist.", exception);
        }
    }

    public boolean removeTitle(int playlistId, int titleId) {
        String sql = "DELETE FROM playlist_titles WHERE playlist_id = ? AND title_id = ?";
        try (Connection connection = DatabaseConnection.open();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, playlistId);
            statement.setInt(2, titleId);
            return statement.executeUpdate() > 0;
        } catch (SQLException exception) {
            throw new IllegalStateException("Error removing title from playlist.", exception);
        }
    }

    private static List<Integer> getTitleIds(Connection connection, int playlistId) throws SQLException {
        String sql = "SELECT title_id FROM playlist_titles WHERE playlist_id = ? ORDER BY title_id";
        List<Integer> titleIds = new ArrayList<>();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, playlistId);
            try (ResultSet results = statement.executeQuery()) {
                while (results.next()) titleIds.add(results.getInt("title_id"));
            }
        }
        return titleIds;
    }

    private static Playlist mapRow(ResultSet results) throws SQLException {
        Playlist playlist = new Playlist(
                results.getString("name"),
                results.getString("type"),
                results.getString("filter_field"),
                results.getString("filter_value"));
        playlist.setId(results.getInt("id"));
        return playlist;
    }
}
