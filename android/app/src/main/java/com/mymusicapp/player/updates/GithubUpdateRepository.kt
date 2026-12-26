package com.mymusicapp.player.updates

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest
import java.util.concurrent.CancellationException

/** GitHub-only distribution. No authentication, media metadata, or background worker. */
internal class GithubUpdateRepository {
    private data class Asset(val url: String, val size: Long)
    sealed interface CheckResult {
        data object NoRelease : CheckResult
        data object Current : CheckResult
        data class Available(val update: AvailableUpdate) : CheckResult
    }

    private val api = "https://api.github.com/repos/${UpdatePolicy.REPOSITORY}/releases/latest"
    private val metaLimit = 8L * 1024L
    private val responseLimit = 512L * 1024L

    fun check(current: UpdateVersion): CheckResult {
        val raw = read(api, responseLimit, allowNotFound = true) ?: return CheckResult.NoRelease
        val json = JSONObject(raw.toString(Charsets.UTF_8))
        require(!json.getBoolean("draft") && !json.getBoolean("prerelease")) { "Not a stable release" }
        val tag = json.getString("tag_name")
        require(tag.startsWith("v")) { "Invalid release tag" }
        val versionName = tag.substring(1)
        if (UpdatePolicy.compareNames(versionName, current.name) <= 0) return CheckResult.Current
        val apkName = "mi-musica-$tag-android-arm.apk"
        val assets = json.getJSONArray("assets")
        fun asset(name: String, max: Long): Asset {
            val matching = (0 until assets.length()).map { assets.getJSONObject(it) }
                .filter { it.optString("name") == name }
            require(matching.size == 1) { "Missing or duplicated release asset" }
            val item = matching.single()
            require(item.optString("state") == "uploaded")
            val url = item.getString("browser_download_url")
            val size = item.getLong("size")
            require(size in 1L..max && UpdatePolicy.isReleaseAsset(url, tag, name)) { "Invalid release asset" }
            return Asset(url, size)
        }
        val apk = asset(apkName, UpdatePolicy.MAX_APK_BYTES)
        val sums = asset("SHA256SUMS.txt", metaLimit)
        val versionFile = asset("version.json", metaLimit)
        val checksumBytes = read(sums.url, metaLimit) ?: error("Missing checksums")
        require(checksumBytes.size.toLong() == sums.size)
        val checksums = UpdatePolicy.parseChecksums(checksumBytes.toString(Charsets.UTF_8), apkName)
        val versionBytes = read(versionFile.url, metaLimit) ?: error("Missing version metadata")
        require(versionBytes.size.toLong() == versionFile.size &&
            UpdatePolicy.sha256(versionBytes) == checksums.getValue("version.json")) { "Version checksum mismatch" }
        val versionJson = JSONObject(versionBytes.toString(Charsets.UTF_8))
        val number = versionJson.get("code")
        require(number is Int || number is Long) { "Version code must be an integer" }
        val version = UpdateVersion(versionJson.getString("name"), (number as Number).toLong())
        UpdatePolicy.requireMatchingTag(tag, version)
        if (!UpdatePolicy.isNewer(current, version)) return CheckResult.Current
        return CheckResult.Available(AvailableUpdate(version, apk.url, apk.size, checksums.getValue(apkName)))
    }

    fun download(update: AvailableUpdate, destination: File, cancelled: () -> Boolean, progress: (Int) -> Unit) {
        require(UpdatePolicy.isValidApkSize(update.bytes))
        val digest = MessageDigest.getInstance("SHA-256")
        var count = 0L
        var lastPercent = -5
        val began = System.nanoTime()
        try {
            connect(update.url, false) { input, length ->
                if (length >= 0) require(length == update.bytes) { "Unexpected content length" }
                FileOutputStream(destination).use { out ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        if (cancelled() || Thread.currentThread().isInterrupted) throw CancellationException("Cancelled")
                        require(System.nanoTime() - began < 600_000_000_000L) { "Download timed out" }
                        val read = input.read(buffer)
                        if (read < 0) break
                        count += read
                        require(count <= update.bytes && count <= UpdatePolicy.MAX_APK_BYTES) { "APK exceeds allowed size" }
                        out.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        val percent = (count * 100 / update.bytes).toInt().coerceIn(0, 100)
                        if (percent >= lastPercent + 5) {
                            progress(percent)
                            lastPercent = percent
                        }
                    }
                    out.fd.sync()
                }
                true
            } ?: error("Missing APK")
            UpdatePolicy.verifyDownload(update.bytes, count, update.sha256, UpdatePolicy.digestHex(digest.digest()))
            progress(100)
        } catch (error: Exception) {
            destination.delete()
            throw error
        }
    }

    private fun read(url: String, limit: Long, allowNotFound: Boolean = false): ByteArray? =
        connect(url, allowNotFound) { input, length ->
            if (length >= 0) require(length <= limit) { "Response too large" }
            val out = ByteArrayOutputStream()
            val buffer = ByteArray(8192)
            var total = 0L
            val start = System.nanoTime()
            while (true) {
                require(System.nanoTime() - start < 30_000_000_000L) { "Response deadline exceeded" }
                val count = input.read(buffer)
                if (count < 0) break
                total += count
                require(total <= limit) { "Response too large" }
                out.write(buffer, 0, count)
            }
            out.toByteArray()
        }

    private fun <T> connect(initial: String, allowNotFound: Boolean, reader: (InputStream, Long) -> T): T? {
        var url = initial
        repeat(5) {
            require(UpdatePolicy.isAllowedRedirect(url)) { "Untrusted download host" }
            val connection = URI(url).toURL().openConnection() as HttpURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 10_000
                connection.readTimeout = 15_000
                connection.useCaches = false
                connection.setRequestProperty("User-Agent", "MiMusica-Android-Update")
                connection.setRequestProperty("Accept-Encoding", "identity")
                connection.setRequestProperty("Accept", if (URI(url).host == "api.github.com") "application/vnd.github+json" else "application/octet-stream")
                when (val status = connection.responseCode) {
                    200 -> return connection.inputStream.use { input -> reader(input, connection.contentLengthLong) }
                    301, 302, 303, 307, 308 -> {
                        val location = connection.getHeaderField("Location") ?: error("Missing redirect location")
                        url = URI(url).resolve(location).toString()
                    }
                    404 -> if (allowNotFound) return null else throw IOException("Release file not found")
                    else -> throw IOException("GitHub HTTP $status")
                }
            } finally {
                connection.disconnect()
            }
        }
        throw IOException("Too many redirects")
    }
}
