package com.mymusicapp.player.library

import com.mymusicapp.player.data.PlaylistTrackEntity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class BackupMergeTest {
  @Test
  fun appendsOnlyMissingSongsInBackupOrderAndCanRunTwice() {
    val current = listOf(PlaylistTrackEntity("p", "a", 0), PlaylistTrackEntity("p", "c", 2))
    val saved = listOf("c", "b", "a", "d", "b")
    val added = missingTracks("p", current, saved)
    assertEquals(listOf(PlaylistTrackEntity("p", "b", 3), PlaylistTrackEntity("p", "d", 4)), added)
    assertEquals(emptyList<PlaylistTrackEntity>(), missingTracks("p", current + added, saved))
  }

  @Test
  fun validatesNamesBeforeMerging() {
    assertThrows(IllegalArgumentException::class.java) { checkedNames(listOf("Rock", " ROCK ")) }
    assertThrows(IllegalArgumentException::class.java) { checkedNames(listOf(" ")) }
    assertEquals(listOf("Álbum"), checkedNames(listOf(" Álbum ")))
  }
}
