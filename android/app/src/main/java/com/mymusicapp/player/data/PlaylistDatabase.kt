package com.mymusicapp.player.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Entity(tableName = "playlists")
data class PlaylistEntity(
  @PrimaryKey val id: String,
  val name: String,
  val createdAt: Long,
)

@Entity(
  tableName = "playlist_tracks",
  primaryKeys = ["playlistId", "position"],
  indices = [Index(value = ["playlistId", "trackId"], unique = true)],
  foreignKeys = [
    ForeignKey(
      entity = PlaylistEntity::class,
      parentColumns = ["id"],
      childColumns = ["playlistId"],
      onDelete = ForeignKey.CASCADE,
    ),
  ],
)
data class PlaylistTrackEntity(
  val playlistId: String,
  val trackId: String,
  val position: Int,
)

@Entity(
  tableName = "playback_history",
  indices = [Index(value = ["trackId"]), Index(value = ["playedAt"])],
)
data class PlaybackHistoryEntity(
  @PrimaryKey(autoGenerate = true) val id: Long = 0,
  val trackId: String,
  val playedAt: Long,
  val listenedMs: Long? = null,
)

/** Tag values read from an audio file, reused until the file changes. */
@Entity(tableName = "track_metadata")
data class TrackMetadataEntity(
  @PrimaryKey val trackId: String,
  val albumId: Long,
  val dateModified: Long,
  val size: Long,
  val title: String?,
  val artist: String?,
  val album: String?,
  val genre: String?,
  val year: Int?,
)

@Entity(tableName = "track_lyrics")
data class TrackLyricsEntity(
  @PrimaryKey val trackId: String,
  val contents: String,
  val updatedAt: Long,
)

@Entity(tableName = "pending_favorites")
data class PendingFavorite(@PrimaryKey val trackId: String)

@Dao
interface PlaylistDao {
  @Insert(onConflict = OnConflictStrategy.IGNORE)
  suspend fun stageFavorites(rows: List<PendingFavorite>)

  @Query("SELECT trackId FROM pending_favorites")
  suspend fun pendingFavorites(): List<String>

  @Query("DELETE FROM pending_favorites")
  suspend fun clearPendingFavorites()

  @Query("SELECT * FROM playlists ORDER BY createdAt, name COLLATE NOCASE")
  suspend fun getPlaylists(): List<PlaylistEntity>

  @Query("SELECT * FROM playlist_tracks ORDER BY playlistId, position")
  suspend fun getPlaylistTracks(): List<PlaylistTrackEntity>

  @Query("SELECT * FROM playlists WHERE id = :playlistId LIMIT 1")
  suspend fun getPlaylist(playlistId: String): PlaylistEntity?

  @Insert
  suspend fun insertPlaylist(playlist: PlaylistEntity)

  @Update
  suspend fun updatePlaylist(playlist: PlaylistEntity)

  @Query("DELETE FROM playlists WHERE id = :playlistId")
  suspend fun deletePlaylist(playlistId: String)

  @Query("DELETE FROM playlist_tracks WHERE playlistId = :playlistId")
  suspend fun deletePlaylistTracks(playlistId: String)

  @Query("UPDATE OR IGNORE playlist_tracks SET trackId = :newId WHERE trackId = :oldId")
  suspend fun remapPlaylistTrack(oldId: String, newId: String)

  @Query("UPDATE playback_history SET trackId = :newId WHERE trackId = :oldId")
  suspend fun remapPlaybackHistory(oldId: String, newId: String)

  @Query("DELETE FROM playlist_tracks WHERE trackId = :trackId")
  suspend fun deletePlaylistTrackReferences(trackId: String)

  @Insert
  suspend fun insertPlaylistTracks(tracks: List<PlaylistTrackEntity>)

  @Insert
  suspend fun insertPlaybackHistory(entry: PlaybackHistoryEntity): Long

  @Query("SELECT EXISTS(SELECT 1 FROM playback_history WHERE trackId = :trackId AND playedAt = :playedAt)")
  suspend fun hasPlaybackHistory(trackId: String, playedAt: Long): Boolean

  @Query("SELECT * FROM playback_history ORDER BY playedAt DESC, id DESC LIMIT 500")
  suspend fun getListeningHistory(): List<PlaybackHistoryEntity>

  @Query("UPDATE playback_history SET listenedMs = :ms WHERE id = :id AND (listenedMs IS NULL OR listenedMs < :ms)")
  suspend fun updateListeningTime(id: Long, ms: Long)

  @Query(
    "SELECT trackId, MAX(playedAt) AS playedAt FROM playback_history " +
      "GROUP BY trackId ORDER BY playedAt DESC, trackId ASC LIMIT 100",
  )
  suspend fun getRecentPlayback(): List<RecentPlaybackEntry>

  @Query(
    "DELETE FROM playback_history WHERE id NOT IN " +
      "(SELECT id FROM playback_history ORDER BY playedAt DESC, id DESC LIMIT 500)",
  )
  suspend fun prunePlaybackHistory()

  @Query(
    "SELECT trackId, COUNT(*) AS plays FROM playback_history " +
      "GROUP BY trackId ORDER BY plays DESC, MAX(playedAt) DESC LIMIT 50",
  )
  suspend fun getTopPlayed(): List<TopPlayedEntry>

  @Query("DELETE FROM playback_history WHERE trackId = :trackId")
  suspend fun deletePlaybackHistoryForTrack(trackId: String)

  @Query("DELETE FROM playback_history")
  suspend fun clearPlaybackHistory()

  @Query("SELECT * FROM track_metadata")
  suspend fun getTrackMetadata(): List<TrackMetadataEntity>

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun insertTrackMetadata(metadata: List<TrackMetadataEntity>)

  @Query("DELETE FROM track_metadata WHERE trackId IN (:trackIds)")
  suspend fun deleteTrackMetadata(trackIds: List<String>)

  @Query("SELECT contents FROM track_lyrics WHERE trackId = :trackId LIMIT 1")
  suspend fun getLyrics(trackId: String): String?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun saveLyrics(lyrics: TrackLyricsEntity)

  @Query("DELETE FROM track_lyrics WHERE trackId = :trackId")
  suspend fun deleteLyrics(trackId: String)

  @Query("UPDATE track_lyrics SET trackId = :newId WHERE trackId = :oldId")
  suspend fun remapLyrics(oldId: String, newId: String)
}

data class TopPlayedEntry(
  val trackId: String,
  val plays: Int,
)

data class RecentPlaybackEntry(
  val trackId: String,
  val playedAt: Long,
)

@Database(
  entities = [
    PlaylistEntity::class,
    PlaylistTrackEntity::class,
    PlaybackHistoryEntity::class,
    TrackMetadataEntity::class,
    TrackLyricsEntity::class,
    PendingFavorite::class,
  ],
  version = 6,
  exportSchema = false,
)
abstract class PlaylistDatabase : RoomDatabase() {
  abstract fun playlistDao(): PlaylistDao

  companion object {
    private val MIGRATION_1_2 = object : Migration(1, 2) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL(
          "CREATE TABLE IF NOT EXISTS `playback_history` " +
            "(`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, " +
            "`trackId` TEXT NOT NULL, `playedAt` INTEGER NOT NULL)",
        )
        db.execSQL(
          "CREATE INDEX IF NOT EXISTS `index_playback_history_trackId` " +
            "ON `playback_history` (`trackId`)",
        )
        db.execSQL(
          "CREATE INDEX IF NOT EXISTS `index_playback_history_playedAt` " +
            "ON `playback_history` (`playedAt`)",
        )
      }
    }

    private val MIGRATION_2_3 = object : Migration(2, 3) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL(
          "CREATE TABLE IF NOT EXISTS `track_metadata` " +
            "(`trackId` TEXT NOT NULL, `albumId` INTEGER NOT NULL, " +
            "`dateModified` INTEGER NOT NULL, `size` INTEGER NOT NULL, " +
            "`title` TEXT, `artist` TEXT, `album` TEXT, `genre` TEXT, " +
            "`year` INTEGER, PRIMARY KEY(`trackId`))",
        )
      }
    }

    private val MIGRATION_3_4 = object : Migration(3, 4) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL(
          "CREATE TABLE IF NOT EXISTS `track_lyrics` " +
            "(`trackId` TEXT NOT NULL, `contents` TEXT NOT NULL, " +
            "`updatedAt` INTEGER NOT NULL, PRIMARY KEY(`trackId`))",
        )
      }
    }

    private val MIGRATION_4_5 = object : Migration(4, 5) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("CREATE TABLE IF NOT EXISTS pending_favorites (trackId TEXT NOT NULL PRIMARY KEY)")
      }
    }

    private val MIGRATION_5_6 = object : Migration(5, 6) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE playback_history ADD COLUMN listenedMs INTEGER")
      }
    }

    @Volatile
    private var instance: PlaylistDatabase? = null

    fun getInstance(context: Context): PlaylistDatabase =
      instance ?: synchronized(this) {
        instance ?: Room.databaseBuilder(
          context.applicationContext,
          PlaylistDatabase::class.java,
          "playlists.db",
        ).addMigrations(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4, MIGRATION_4_5, MIGRATION_5_6).build().also { instance = it }
      }
  }
}
