package com.maxxxinema.model;

import java.util.ArrayList;
import java.util.List;

public class Playlist {
    private int id;
    private String name;
    private String type;
    private String filterField;
    private String filterValue;
    private List<Integer> titleIds = new ArrayList<>();

    public Playlist() {
    }

    public Playlist(String name, String type, String filterField, String filterValue) {
        this.name = name;
        this.type = type;
        this.filterField = filterField;
        this.filterValue = filterValue;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getName() { return name; }
    public String getType() { return type; }
    public String getFilterField() { return filterField; }
    public String getFilterValue() { return filterValue; }
    public List<Integer> getTitleIds() { return titleIds; }
    public void setTitleIds(List<Integer> titleIds) { this.titleIds = titleIds; }
}
