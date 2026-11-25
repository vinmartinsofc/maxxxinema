package com.maxxxinema.service;

import com.maxxxinema.model.WatchedTitle;
import com.maxxxinema.repository.WatchedTitleRepository;

import java.time.LocalDate;
import java.util.List;

public class WatchedService {
    private final WatchedTitleRepository repository = new WatchedTitleRepository();

    public boolean save(int titleId, LocalDate date, double rating, String comment) {
        return repository.save(new WatchedTitle(titleId, date, rating, comment));
    }

    public void getAll() {
        List<WatchedTitle> watched = repository.getAll();

        if (watched.isEmpty()) {
            System.out.println("No watched titles yet");
            return;
        }

        watched.forEach(System.out::println);
    }

    public boolean delete(int id) {
        return repository.delete(id);
    }

}