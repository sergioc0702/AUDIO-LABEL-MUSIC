package com.mymusicapp.player.library

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class Mp3CopyExporterTest {
  @Test
  fun buildsUtf8Id3TagsAndFrontCoverWithoutAndroidIo() {
    val artwork = byteArrayOf(1, 2, 3, 4)
    val tag = Mp3CopyExporter.buildTag(
      mapOf("title" to "Canción", "artist" to "Artista", "year" to "2025"),
      "image/png",
      artwork,
    )

    assertEquals("ID3", String(tag, 0, 3, Charsets.US_ASCII))
    assertEquals(3, tag[3].toInt()) // ID3v2.3
    val data = String(tag, Charsets.ISO_8859_1)
    assertTrue(data.contains("TIT2"))
    assertEquals(1, tag[20].toInt()) // ID3v2.3 UTF-16 with BOM
    assertEquals(0xfe, tag[21].toInt() and 0xff)
    assertEquals(0xff, tag[22].toInt() and 0xff)
    assertTrue(data.contains("TPE1"))
    assertTrue(data.contains("TYER"))
    assertTrue(data.contains("APIC"))
    assertTrue(data.contains("image/png"))
    val apic = data.indexOf("APIC")
    assertEquals(0, tag[apic + 10].toInt()) // APIC description uses encoding 0
    assertArrayEquals(artwork, tag.copyOfRange(tag.size - artwork.size, tag.size))
  }
}
