package com.mymusicapp.player.updates

import org.junit.Assert.*
import org.junit.Test

class UpdatePolicyTest {
    private val official = "7aca8eb6f7d75ccc648e249906aa8f4597f91b778e557d61f83392cc293fd1f9"
    private val debug = "fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c"
    private val packageName = "com.mymusicapp.player"
    private val current = UpdateVersion("1.0.0", 1)
    private val next = UpdateVersion("1.0.1", 2)
    private val apk = "mi-musica-v1.0.1-android-arm.apk"
    private val a = "a".repeat(64)
    private val b = "b".repeat(64)

    @Test fun onlyNewerNameAndCodeCanUpdate() {
        assertTrue(UpdatePolicy.isNewer(current, next))
        assertFalse(UpdatePolicy.isNewer(current, current))
        assertFalse(UpdatePolicy.isNewer(current, UpdateVersion("0.9.9", 1)))
        assertFalse(UpdatePolicy.isNewer(current, UpdateVersion("1.0.1", 1)))
        assertThrows(IllegalArgumentException::class.java) {
            UpdatePolicy.isNewer(current, UpdateVersion("1.0.0", 2))
        }
    }

    @Test fun rejectsMalformedVersionsAndCodes() {
        listOf("1.0", "01.0.0", "1.0.0-beta", "1.0.99999999999999999999999999999").forEach {
            assertThrows(IllegalArgumentException::class.java) { UpdatePolicy.validateVersion(UpdateVersion(it, 2)) }
        }
        assertThrows(IllegalArgumentException::class.java) { UpdatePolicy.validateVersion(UpdateVersion("1.0.1", 0)) }
        assertThrows(IllegalArgumentException::class.java) { UpdatePolicy.requireMatchingTag("v1.0.0", next) }
    }

    @Test fun checksExactlyBothRequiredChecksums() {
        assertEquals(mapOf(apk to a, "version.json" to b), UpdatePolicy.parseChecksums("$a  $apk\n$b  version.json\n", apk))
        listOf("$a  $apk", "$a  $apk\n$b  $apk\n$b  version.json", "$a  ../$apk\n$b  version.json", "bad  $apk\n$b  version.json", "$a  $apk\n$b  version.json\n$b  extra").forEach {
            assertThrows(IllegalArgumentException::class.java) { UpdatePolicy.parseChecksums(it, apk) }
        }
    }

    @Test fun onlyOfficialExactAssetsAndHttpsRedirectHosts() {
        val base = "https://github.com/sergioc0702/AUDIO-LABEL-MUSIC/releases/download/v1.0.1/"
        assertTrue(UpdatePolicy.isReleaseAsset(base + apk, "v1.0.1", apk))
        assertFalse(UpdatePolicy.isReleaseAsset(base + "other.apk", "v1.0.1", apk))
        assertFalse(UpdatePolicy.isReleaseAsset("https://evil.test/" + apk, "v1.0.1", apk))
        assertFalse(UpdatePolicy.isReleaseAsset("https://github.com.evil.test/" + apk, "v1.0.1", apk))
        assertTrue(UpdatePolicy.isAllowedRedirect("https://release-assets.githubusercontent.com/a?token=1"))
        assertFalse(UpdatePolicy.isAllowedRedirect("http://release-assets.githubusercontent.com/a"))
        assertFalse(UpdatePolicy.isAllowedRedirect("https://github.com@evil.test/a"))
        assertFalse(UpdatePolicy.isAllowedRedirect("https://github.com:444/a"))
    }

    @Test fun verifiesPackageVersionAndSingleOfficialSigner() {
        val valid = UpdateIdentity(packageName, next, listOf(official))
        UpdatePolicy.verifyPackage(packageName, next, valid, official)
        listOf(
            valid.copy(packageName = "another.app"),
            valid.copy(version = current),
            valid.copy(certificateDigests = listOf(debug)),
            valid.copy(certificateDigests = listOf(official, debug)),
            valid.copy(certificateDigests = emptyList())
        ).forEach {
            assertThrows(IllegalArgumentException::class.java) {
                UpdatePolicy.verifyPackage(packageName, next, it, official)
            }
        }
        assertFalse(UpdatePolicy.isOfficialSigner(listOf(debug), official))
        assertFalse(UpdatePolicy.isOfficialSigner(listOf(debug), debug))
    }

    @Test fun automaticChecksHaveADailyCeiling() {
        val now = 100_000_000L
        assertTrue(UpdatePolicy.mayCheckAutomatically(now, 0L, true))
        assertFalse(UpdatePolicy.mayCheckAutomatically(now, now - 60_000L, true))
        assertTrue(UpdatePolicy.mayCheckAutomatically(now, now - UpdatePolicy.CHECK_INTERVAL_MILLIS, true))
        assertFalse(UpdatePolicy.mayCheckAutomatically(now, 0L, false))
        assertTrue(UpdatePolicy.mayCheckAutomatically(now, now + 10_000L, true))
    }

    @Test fun boundsDownloadsAndValidatesExactByteCount() {
        assertTrue(UpdatePolicy.isValidApkSize(45_000_000L))
        assertFalse(UpdatePolicy.isValidApkSize(0L))
        assertFalse(UpdatePolicy.isValidApkSize(UpdatePolicy.MAX_APK_BYTES + 1L))
        assertThrows(IllegalArgumentException::class.java) {
            UpdatePolicy.verifyDownload(10, 11, a, a)
        }
        assertThrows(IllegalArgumentException::class.java) {
            UpdatePolicy.verifyDownload(10, 10, a, b)
        }
        UpdatePolicy.verifyDownload(10, 10, a, a)
    }
}
