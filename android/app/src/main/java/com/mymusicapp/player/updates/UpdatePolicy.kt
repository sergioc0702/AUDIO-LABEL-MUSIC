package com.mymusicapp.player.updates

import java.net.URI
import java.security.MessageDigest
import java.util.Locale

internal data class UpdateVersion(val name: String, val code: Long)
internal data class UpdateIdentity(
    val packageName: String,
    val version: UpdateVersion,
    val certificateDigests: List<String>,
)
internal data class AvailableUpdate(
    val version: UpdateVersion,
    val url: String,
    val bytes: Long,
    val sha256: String,
)

internal object UpdatePolicy {
    const val REPOSITORY = "sergioc0702/AUDIO-LABEL-MUSIC"
    const val CHECK_INTERVAL_MILLIS = 24L * 60L * 60L * 1000L
    const val MAX_APK_BYTES = 100L * 1024L * 1024L
    private const val DEBUG_CERT = "fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c"
    private val hex = Regex("[a-f0-9]{64}")
    private val stableVersion = Regex("(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)")
    private val hosts = setOf("api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com", "github-releases.githubusercontent.com")

    private fun components(name: String): List<Long> {
        require(name.length <= 40 && stableVersion.matches(name)) { "Invalid stable release version" }
        return name.split('.').map { requireNotNull(it.toLongOrNull()) { "Invalid version component" } }
    }

    fun validateVersion(version: UpdateVersion): UpdateVersion {
        components(version.name)
        require(version.code in 1L..2_100_000_000L) { "Invalid Android versionCode" }
        return version
    }

    fun compareNames(left: String, right: String): Int {
        val a = components(left)
        val b = components(right)
        for (i in a.indices) {
            val difference = a[i].compareTo(b[i])
            if (difference != 0) return difference
        }
        return 0
    }

    fun isNewer(current: UpdateVersion, candidate: UpdateVersion): Boolean {
        validateVersion(current)
        validateVersion(candidate)
        if (candidate.code <= current.code) return false
        require(compareNames(candidate.name, current.name) > 0) { "Inconsistent release version" }
        return true
    }

    fun requireMatchingTag(tag: String, version: UpdateVersion) {
        validateVersion(version)
        require(tag == "v" + version.name) { "Release tag does not match version metadata" }
    }

    fun mayCheckAutomatically(now: Long, last: Long, enabled: Boolean): Boolean =
        enabled && (last <= 0 || now < last || now - last >= CHECK_INTERVAL_MILLIS)

    fun isValidApkSize(bytes: Long): Boolean = bytes in 1L..MAX_APK_BYTES

    private fun safeUri(url: String): URI? = try {
        URI(url).takeIf { uri ->
            uri.scheme.equals("https", true) && uri.host != null &&
                (uri.port == -1 || uri.port == 443) &&
                uri.rawUserInfo == null && uri.rawFragment == null
        }
    } catch (_: Exception) { null }

    fun isAllowedRedirect(url: String): Boolean =
        safeUri(url)?.host?.lowercase(Locale.ROOT) in hosts

    fun isReleaseAsset(url: String, tag: String, filename: String): Boolean {
        val version = tag.removePrefix("v")
        if (!stableVersion.matches(version) || !tag.startsWith("v")) return false
        if (filename !in setOf("mi-musica-$tag-android-arm.apk", "version.json", "SHA256SUMS.txt")) return false
        val uri = safeUri(url) ?: return false
        return uri.host.equals("github.com", true) && uri.rawQuery == null &&
            uri.rawPath == "/$REPOSITORY/releases/download/$tag/$filename"
    }

    fun parseChecksums(text: String, apkName: String): Map<String, String> {
        val names = setOf(apkName, "version.json")
        val entries = linkedMapOf<String, String>()
        for (line in text.lineSequence().filter { it.isNotBlank() }) {
            val match = Regex("^([0-9A-Fa-f]{64})[ \\t]+\\*?([^ \\t]+)$").matchEntire(line.trim())
            require(match != null) { "Invalid SHA-256 manifest" }
            val (digest, name) = match.destructured
            require(name in names && name !in entries) { "Unexpected or duplicated checksum" }
            entries[name] = digest.lowercase(Locale.ROOT)
        }
        require(entries.keys == names) { "Missing release checksums" }
        return entries
    }

    fun isOfficialSigner(actual: List<String>, expected: String): Boolean =
        hex.matches(expected) && expected != DEBUG_CERT &&
            actual.size == 1 && actual[0].lowercase(Locale.ROOT) == expected

    fun verifyPackage(packageName: String, version: UpdateVersion, actual: UpdateIdentity, expected: String) {
        require(actual.packageName == packageName) { "Different Android package" }
        require(actual.version == version) { "Unexpected APK version" }
        require(isOfficialSigner(actual.certificateDigests, expected)) { "Untrusted APK certificate" }
    }

    fun verifyDownload(expectedSize: Long, actualSize: Long, expectedDigest: String, actualDigest: String) {
        require(isValidApkSize(expectedSize) && expectedSize == actualSize) { "Incomplete or oversized APK" }
        require(hex.matches(expectedDigest) && expectedDigest == actualDigest.lowercase(Locale.ROOT)) {
            "APK checksum does not match"
        }
    }

    fun digestHex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }
    fun sha256(bytes: ByteArray): String = digestHex(MessageDigest.getInstance("SHA-256").digest(bytes))
}
