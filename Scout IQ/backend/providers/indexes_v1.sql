SET LOCAL search_path = football_archive, public;
ALTER TABLE event ADD PRIMARY KEY (game_id,ordinal);
ALTER TABLE event ADD FOREIGN KEY (game_id) REFERENCES game;
ALTER TABLE event ADD FOREIGN KEY (team_id) REFERENCES team;
ALTER TABLE event ADD FOREIGN KEY (player_id) REFERENCES player;
CREATE INDEX archive_event_player ON event(player_id,game_id);
CREATE INDEX archive_event_kind ON event(game_id,kind);
CREATE INDEX archive_player_name ON player(lower(name));
CREATE INDEX archive_game_comp ON game(competition_id,season_id,kickoff);
CREATE VIEW appearance AS SELECT DISTINCT game_id,team_id,player_id FROM event WHERE player_id IS NOT NULL UNION SELECT game_id,team_id,player_id FROM lineup WHERE starter AND player_id IS NOT NULL;
CREATE MATERIALIZED VIEW match_metrics AS
 SELECT game_id,team_id,player_id,count(*) events,
 count(*) FILTER(WHERE kind='Pass') passes,
 count(*) FILTER(WHERE kind='Pass' AND 1801=ANY(tags)) completed_passes,
 count(*) FILTER(WHERE kind='Shot' OR subtype IN ('Penalty','Free kick shot')) shots,
 count(*) FILTER(WHERE (kind='Shot' OR subtype IN ('Penalty','Free kick shot')) AND 101=ANY(tags) AND NOT 102=ANY(tags)) goals,
 count(*) FILTER(WHERE 301=ANY(tags)) assists,
 count(*) FILTER(WHERE kind='Pass' AND 302=ANY(tags)) key_passes,
 count(*) FILTER(WHERE 1401=ANY(tags)) interceptions,
 count(*) FILTER(WHERE 1601=ANY(tags)) sliding_tackles,
 count(*) FILTER(WHERE kind='Duel') duels, count(*) FILTER(WHERE subtype='Air duel') aerial_duels,
 count(*) FILTER(WHERE 503=ANY(tags) OR 504=ANY(tags)) take_ons
 FROM event WHERE player_id IS NOT NULL AND period<>'P' GROUP BY game_id,team_id,player_id;
CREATE UNIQUE INDEX archive_metrics_game_player ON match_metrics(player_id,game_id,team_id);
CREATE VIEW season_metrics AS SELECT g.competition_id,g.season_id,m.team_id,m.player_id,count(*) matches,sum(events) events,sum(passes) passes,sum(completed_passes) completed_passes,sum(shots) shots,sum(goals) goals,sum(assists) assists,sum(key_passes) key_passes,sum(interceptions) interceptions,sum(sliding_tackles) sliding_tackles,sum(duels) duels,sum(aerial_duels) aerial_duels,sum(take_ons) take_ons FROM match_metrics m JOIN game g ON g.id=m.game_id GROUP BY 1,2,3,4;
