package com.mymusicapp.player.library

import android.content.ContentResolver
import android.net.Uri
import java.io.InputStream
import java.io.BufferedInputStream
import java.io.OutputStream
import java.io.IOException
import org.json.JSONObject

/** Writes a new ID3v2.3 header followed by the untouched MPEG audio frames. */
internal object Mp3CopyExporter {
  private const val MAX_COVER_BYTES = 10 * 1024 * 1024

  fun write(resolver: ContentResolver, source: Uri, coverUri: String?, metadata: JSONObject, output: OutputStream) {
    var coverMime: String? = null
    var picture: ByteArray? = null
    coverUri?.takeIf { it.isNotBlank() }?.let { value ->
      val uri = Uri.parse(value)
      coverMime = resolver.getType(uri)?.takeIf { it.startsWith("image/") } ?: "image/jpeg"
      picture = resolver.openInputStream(uri)?.use { readBounded(it, MAX_COVER_BYTES) }
        ?: throw IOException("No se pudo leer la portada elegida.")
    }
    val tag = buildTag(
      mapOf("title" to metadata.optString("title"), "artist" to metadata.optString("artist"),
        "album" to metadata.optString("album"), "genre" to metadata.optString("genre"),
        "year" to metadata.optString("year")),
      coverMime, picture,
    )
    output.write(tag)
    resolver.openInputStream(source)?.let(::BufferedInputStream)?.use { input ->
      skipExistingId3(input)
      input.copyTo(output)
    } ?: throw IOException("No se pudo leer la canción original.")
  }

  internal fun buildTag(fields: Map<String, String>, coverMime: String? = null, picture: ByteArray? = null): ByteArray {
    val frames = ArrayList<ByteArray>()
    textFrame("TIT2", fields["title"].orEmpty())?.let(frames::add)
    textFrame("TPE1", fields["artist"].orEmpty())?.let(frames::add)
    textFrame("TALB", fields["album"].orEmpty())?.let(frames::add)
    textFrame("TCON", fields["genre"].orEmpty())?.let(frames::add)
    textFrame("TYER", fields["year"].orEmpty())?.let(frames::add)
    if (picture != null && picture.isNotEmpty()) {
      val mime = coverMime?.takeIf { it.startsWith("image/") } ?: "image/jpeg"
      frames.add(binaryFrame("APIC", byteArrayOf(0) + (mime + "\u0000").toByteArray(Charsets.ISO_8859_1) + byteArrayOf(3, 0) + picture))
    }
    val body = frames.fold(ByteArray(0)) { acc, frame -> acc + frame }
    return byteArrayOf('I'.code.toByte(), 'D'.code.toByte(), '3'.code.toByte(), 3, 0, 0) + syncSafe(body.size) + body
  }

  private fun readBounded(input: InputStream, maxBytes: Int): ByteArray {
    val output = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (true) {
      val count = input.read(buffer)
      if (count < 0) break
      if (output.size() + count > maxBytes) throw IOException("La portada supera los 10 MB permitidos.")
      output.write(buffer, 0, count)
    }
    return output.toByteArray()
  }

  private fun textFrame(id: String, value: String): ByteArray? = value.trim().takeIf { it.isNotEmpty() }?.let {
    binaryFrame(id, byteArrayOf(1) + it.toByteArray(Charsets.UTF_16))
  }

  private fun binaryFrame(id: String, data: ByteArray): ByteArray = id.toByteArray(Charsets.US_ASCII) + intBytes(data.size) + byteArrayOf(0, 0) + data
  private fun intBytes(value: Int) = byteArrayOf((value ushr 24).toByte(), (value ushr 16).toByte(), (value ushr 8).toByte(), value.toByte())
  private fun syncSafe(value: Int) = byteArrayOf(((value ushr 21) and 0x7f).toByte(), ((value ushr 14) and 0x7f).toByte(), ((value ushr 7) and 0x7f).toByte(), (value and 0x7f).toByte())

  private fun skipExistingId3(input: InputStream) {
    input.mark(10)
    val header = ByteArray(10)
    var count = 0
    while (count < 10) { val n = input.read(header, count, 10 - count); if (n < 0) break; count += n }
    if (count != 10 || header[0] != 'I'.code.toByte() || header[1] != 'D'.code.toByte() || header[2] != '3'.code.toByte()) {
      input.reset()
      return
    }
    val size = ((header[6].toInt() and 0x7f) shl 21) or ((header[7].toInt() and 0x7f) shl 14) or ((header[8].toInt() and 0x7f) shl 7) or (header[9].toInt() and 0x7f)
    var remaining = size + if (header[5].toInt() and 0x10 != 0) 10 else 0
    while (remaining > 0) { val skipped = input.skip(remaining.toLong()).toInt(); if (skipped <= 0) { if (input.read() < 0) break else remaining-- } else remaining -= skipped }
  }
}
