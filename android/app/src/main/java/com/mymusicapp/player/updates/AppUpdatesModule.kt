package com.mymusicapp.player.updates

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ViewManager
import com.mymusicapp.player.BuildConfig
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.CancellationException
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

class AppUpdatesPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(AppUpdatesModule(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}

internal class AppUpdatesModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val prefs = context.getSharedPreferences("github_updates", Context.MODE_PRIVATE)
    // No thread until a request, and the worker expires after a short idle period.
    private val io = ThreadPoolExecutor(0, 1, 15L, TimeUnit.SECONDS, LinkedBlockingQueue())
    private val busy = AtomicBoolean(false)
    private val cancelled = AtomicBoolean(false)
    private val repository = GithubUpdateRepository()
    private val directory = File(context.cacheDir, "github-updates")
    private val partial = File(directory, "update.part.apk")
    private val apk = File(directory, "verified-update.apk")
    private val expected = BuildConfig.RELEASE_CERT_SHA256
    private var available: AvailableUpdate? = null

    private data class Ready(val version: UpdateVersion, val bytes: Long, val sha256: String)

    override fun getName() = "AppUpdates"

    @Suppress("DEPRECATION")
    private fun packageFlags() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
        PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

    @Suppress("DEPRECATION")
    private fun identity(info: PackageInfo): UpdateIdentity {
        val signers = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
            info.signingInfo?.apkContentsSigners else info.signatures
        val digests = signers.orEmpty().map { UpdatePolicy.sha256(it.toByteArray()) }
        val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
        return UpdateIdentity(info.packageName, UpdateVersion(info.versionName ?: "", code), digests)
    }

    @Suppress("DEPRECATION")
    private fun currentIdentity(): UpdateIdentity =
        identity(context.packageManager.getPackageInfo(context.packageName, packageFlags()))

    @Suppress("DEPRECATION")
    private fun checkApk(file: File, version: UpdateVersion) {
        val info = context.packageManager.getPackageArchiveInfo(file.absolutePath, packageFlags())
            ?: error("APK cannot be inspected")
        UpdatePolicy.verifyPackage(context.packageName, version, identity(info), expected)
    }

    private fun official(current: UpdateIdentity): Boolean =
        UpdatePolicy.isOfficialSigner(current.certificateDigests, expected)

    private fun requireOfficial(current: UpdateIdentity) {
        require(BuildConfig.GITHUB_UPDATES_ENABLED && official(current)) { "Official GitHub signing required" }
    }

    private fun fileDigest(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { stream ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = stream.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return UpdatePolicy.digestHex(digest.digest())
    }

    private fun clearReady() {
        prefs.edit().remove("ready_name").remove("ready_code").remove("ready_bytes").remove("ready_sha").apply()
        apk.delete()
    }

    private fun storedReady(current: UpdateIdentity): Ready? {
        val name = prefs.getString("ready_name", null) ?: return null
        val candidate = Ready(UpdateVersion(name, prefs.getLong("ready_code", 0)), prefs.getLong("ready_bytes", 0), prefs.getString("ready_sha", "") ?: "")
        val valid = runCatching {
            UpdatePolicy.isNewer(current.version, candidate.version) && UpdatePolicy.isValidApkSize(candidate.bytes) &&
                apk.isFile && apk.length() == candidate.bytes && Regex("[a-f0-9]{64}").matches(candidate.sha256)
        }.getOrDefault(false)
        if (!valid) {
            clearReady()
            return null
        }
        return candidate
    }

    private fun persistReady(update: AvailableUpdate) {
        prefs.edit().putString("ready_name", update.version.name)
            .putLong("ready_code", update.version.code)
            .putLong("ready_bytes", update.bytes)
            .putString("ready_sha", update.sha256).apply()
    }

    private fun result(status: String, version: UpdateVersion? = null, bytes: Long? = null): WritableMap =
        Arguments.createMap().apply {
            putString("status", status)
            version?.let { putString("version", it.name); putDouble("code", it.code.toDouble()) }
            bytes?.let { putDouble("bytes", it.toDouble()) }
        }

    private fun runJob(promise: Promise, resetCancellation: Boolean = false, action: () -> Unit) {
        if (!busy.compareAndSet(false, true)) {
            promise.reject("E_UPDATE_BUSY", "Ya hay una operación de actualización en curso.")
            return
        }
        if (resetCancellation) cancelled.set(false)
        try {
            io.execute {
                try {
                    action()
                } catch (_: CancellationException) {
                    promise.reject("E_UPDATE_CANCELLED", "Descarga cancelada.")
                } catch (_: Exception) {
                    promise.reject("E_UPDATE", "No se pudo comprobar o verificar la actualización.")
                } finally {
                    busy.set(false)
                }
            }
        } catch (_: Exception) {
            busy.set(false)
            promise.reject("E_UPDATE", "El actualizador no está disponible.")
        }
    }

    @ReactMethod
    fun getStatus(promise: Promise) = runJob(promise) {
        val current = currentIdentity()
        val supported = BuildConfig.GITHUB_UPDATES_ENABLED
        val isOfficial = supported && official(current)
        partial.delete()
        if (isOfficial) {
            // Clean up a completed previous update and restore a ready download after restart.
            if (prefs.getString("ready_name", null) == null) apk.delete()
        }
        val ready = if (isOfficial) storedReady(current) else null
        promise.resolve(Arguments.createMap().apply {
            putBoolean("enabled", supported)
            putBoolean("official", isOfficial)
            putBoolean("automatic", prefs.getBoolean("automatic", true))
            putString("installedVersion", current.version.name)
            putDouble("installedCode", current.version.code.toDouble())
            if (ready != null) putMap("ready", result("ready", ready.version, ready.bytes))
        })
    }

    @ReactMethod
    fun setAutomatic(enabled: Boolean, promise: Promise) {
        prefs.edit().putBoolean("automatic", enabled).apply()
        promise.resolve(enabled)
    }

    @ReactMethod
    fun checkForUpdate(force: Boolean, promise: Promise) = runJob(promise) {
        val current = currentIdentity()
        if (!BuildConfig.GITHUB_UPDATES_ENABLED) {
            promise.resolve(result("disabled"))
            return@runJob
        }
        if (!official(current)) {
            promise.resolve(result("migration_required"))
            return@runJob
        }
        val now = System.currentTimeMillis()
        if (!force && !UpdatePolicy.mayCheckAutomatically(now, prefs.getLong("last_check", 0), prefs.getBoolean("automatic", true))) {
            val ready = storedReady(current)
            val update = available
            promise.resolve(when {
                ready != null -> result("ready", ready.version, ready.bytes)
                update != null -> result("available", update.version, update.bytes)
                else -> result("throttled")
            })
            return@runJob
        }
        // Throttle failed checks as well, so offline launches do not repeatedly wake the radio.
        prefs.edit().putLong("last_check", now).apply()
        when (val checked = repository.check(current.version)) {
            GithubUpdateRepository.CheckResult.NoRelease -> {
                available = null
                clearReady()
                promise.resolve(result("no_release"))
            }
            GithubUpdateRepository.CheckResult.Current -> {
                available = null
                clearReady()
                promise.resolve(result("up_to_date"))
            }
            is GithubUpdateRepository.CheckResult.Available -> {
                available = checked.update
                val ready = storedReady(current)
                promise.resolve(if (ready != null && ready.version == checked.update.version &&
                    ready.sha256 == checked.update.sha256 && ready.bytes == checked.update.bytes)
                    result("ready", ready.version, ready.bytes)
                else result("available", checked.update.version, checked.update.bytes))
            }
        }
    }

    @ReactMethod
    fun downloadUpdate(promise: Promise) = runJob(promise, resetCancellation = true) {
        val current = currentIdentity()
        requireOfficial(current)
        val update = requireNotNull(available) { "Check for updates first" }
        require(UpdatePolicy.isNewer(current.version, update.version))
        val ready = storedReady(current)
        if (ready != null && ready.version == update.version && ready.sha256 == update.sha256 &&
            ready.bytes == update.bytes && fileDigest(apk) == update.sha256) {
            checkApk(apk, update.version)
            promise.resolve(result("ready", ready.version, ready.bytes))
            return@runJob
        }
        if (!directory.isDirectory) require(directory.mkdirs()) { "Cannot create private cache" }
        require(directory.canonicalFile.parentFile == context.cacheDir.canonicalFile)
        require(directory.usableSpace >= update.bytes + 8L * 1024L * 1024L) { "Insufficient space" }
        clearReady()
        partial.delete()
        try {
            repository.download(update, partial, { cancelled.get() }) { progress ->
                runCatching {
                    context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("miMusicaUpdateProgress", progress)
                }
            }
            if (cancelled.get()) throw CancellationException("Cancelled")
            checkApk(partial, update.version)
            require(partial.renameTo(apk)) { "Cannot move verified APK" }
            persistReady(update)
            promise.resolve(result("ready", update.version, update.bytes))
        } finally {
            partial.delete()
        }
    }

    @ReactMethod
    fun cancelDownload() { cancelled.set(true) }

    @ReactMethod
    fun installUpdate(promise: Promise) = runJob(promise) {
        val current = currentIdentity()
        requireOfficial(current)
        val ready = requireNotNull(storedReady(current)) { "No verified update" }
        try {
            UpdatePolicy.verifyDownload(ready.bytes, apk.length(), ready.sha256, fileDigest(apk))
            checkApk(apk, ready.version)
        } catch (error: Exception) {
            clearReady()
            throw error
        }
        context.runOnUiQueueThread {
            try {
                val activity = context.currentActivity ?: error("No active screen")
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
                    activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName)))
                    promise.resolve("permission_required")
                } else {
                    val uri = FileProvider.getUriForFile(context, context.packageName + ".updates", apk)
                    activity.startActivity(Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, "application/vnd.android.package-archive")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        clipData = android.content.ClipData.newRawUri("Mi Música update", uri)
                    })
                    promise.resolve("installer_opened")
                }
            } catch (_: Exception) {
                promise.reject("E_UPDATE_INSTALL", "No se pudo abrir el instalador de Android.")
            }
        }
    }

    override fun invalidate() {
        cancelled.set(true)
        io.shutdownNow()
        super.invalidate()
    }
}
