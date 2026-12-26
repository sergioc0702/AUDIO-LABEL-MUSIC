package com.mymusicapp.player.library

import com.mymusicapp.player.data.PlaylistTrackEntity

internal fun checkedNames(names: List<String>): List<String> {
  val seen = java.util.TreeSet(String.CASE_INSENSITIVE_ORDER)
  return names.map { raw ->
    val name = raw.trim()
    require(name.isNotEmpty() && seen.add(name)) { "Nombre de lista repetido o vacío." }
    name
  }
}

// Room returns rows sorted by position. Gaps may remain after a deletion.
internal fun missingTracks(
  playlistId: String,
  current: List<PlaylistTrackEntity>,
  saved: List<String>,
): List<PlaylistTrackEntity> {
  val seen = current.mapTo(mutableSetOf()) { it.trackId }
  var position = (current.lastOrNull()?.position ?: -1) + 1
  return saved.mapNotNull { id ->
    if (seen.add(id)) PlaylistTrackEntity(playlistId, id, position++) else null
  }
}
