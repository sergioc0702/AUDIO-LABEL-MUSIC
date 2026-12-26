package com.doublesymmetry.kotlinaudio.audio

import android.content.Context
import android.os.Handler
import com.google.android.exoplayer2.Renderer
import com.google.android.exoplayer2.audio.AudioRendererEventListener
import com.google.android.exoplayer2.audio.AudioSink
import com.google.android.exoplayer2.audio.MediaCodecAudioRenderer
import com.google.android.exoplayer2.mediacodec.MediaCodecAdapter
import com.google.android.exoplayer2.mediacodec.MediaCodecSelector
import com.google.android.exoplayer2.DefaultRenderersFactory
import com.google.android.exoplayer2.audio.AudioProcessor
import com.google.android.exoplayer2.audio.DefaultAudioSink
import com.google.android.exoplayer2.audio.AudioProcessor.AudioFormat
import com.google.android.exoplayer2.C
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

const val EQUALIZER_BAND_COUNT = 5
const val EQUALIZER_MIN_GAIN_DB = -12f
const val EQUALIZER_MAX_GAIN_DB = 12f

data class EqualizerSettings(
    val enabled: Boolean = false,
    val bandGainsDb: List<Float> = List(EQUALIZER_BAND_COUNT) { 0f },
)

object SoftwareEqualizer {
    @Volatile
    private var settings = EqualizerSettings()

    fun snapshot(): EqualizerSettings = settings

    fun update(enabled: Boolean, bandGainsDb: List<Float>) {
        require(bandGainsDb.size == EQUALIZER_BAND_COUNT)
        require(
            bandGainsDb.all {
                it.isFinite() && it in EQUALIZER_MIN_GAIN_DB..EQUALIZER_MAX_GAIN_DB
            },
        )
        settings = EqualizerSettings(enabled, bandGainsDb.toList())
    }
}

internal class SoftwareEqualizerRenderersFactory(context: Context) :
    DefaultRenderersFactory(context) {
    private val crossfade = CrossfadeAudioProcessor()

    override fun buildAudioSink(
        context: Context,
        enableFloatOutput: Boolean,
        enableAudioTrackPlaybackParams: Boolean,
        enableOffload: Boolean,
    ) = DefaultAudioSink.Builder(context)
        // The blend comes first so that the equalizer shapes the mixed sound.
        .setAudioProcessors(arrayOf(crossfade, SoftwareEqualizerAudioProcessor()))
        .setEnableFloatOutput(enableFloatOutput)
        .setEnableAudioTrackPlaybackParams(enableAudioTrackPlaybackParams)
        .setOffloadMode(
            if (enableOffload) {
                DefaultAudioSink.OFFLOAD_MODE_ENABLED_GAPLESS_REQUIRED
            } else {
                DefaultAudioSink.OFFLOAD_MODE_DISABLED
            },
        )
        .build()

    override fun buildAudioRenderers(
        context: Context,
        extensionRendererMode: Int,
        mediaCodecSelector: MediaCodecSelector,
        enableDecoderFallback: Boolean,
        audioSink: AudioSink,
        eventHandler: Handler,
        eventListener: AudioRendererEventListener,
        out: ArrayList<Renderer>,
    ) {
        out.add(
            SongChangeAudioRenderer(
                context,
                codecAdapterFactory,
                mediaCodecSelector,
                enableDecoderFallback,
                eventHandler,
                eventListener,
                audioSink,
                crossfade,
            ),
        )
    }
}

/** Tells the crossfade when the audio it receives starts to belong to another song. */
private class SongChangeAudioRenderer(
    context: Context,
    codecAdapterFactory: MediaCodecAdapter.Factory,
    mediaCodecSelector: MediaCodecSelector,
    enableDecoderFallback: Boolean,
    eventHandler: Handler,
    eventListener: AudioRendererEventListener,
    audioSink: AudioSink,
    private val crossfade: CrossfadeAudioProcessor,
) : MediaCodecAudioRenderer(
    context,
    codecAdapterFactory,
    mediaCodecSelector,
    enableDecoderFallback,
    eventHandler,
    eventListener,
    audioSink,
) {
    override fun onProcessedStreamChange() {
        crossfade.onStreamChange()
        super.onProcessedStreamChange()
    }

    override fun onPositionReset(positionUs: Long, joining: Boolean) {
        crossfade.cancelBlend()
        super.onPositionReset(positionUs, joining)
    }

    override fun onDisabled() {
        crossfade.cancelBlend()
        super.onDisabled()
    }
}

internal class SoftwareEqualizerAudioProcessor : AudioProcessor {
    private val frequenciesHz = floatArrayOf(60f, 250f, 1_000f, 4_000f, 12_000f)
    private var sampleRateHz = 0
    private var channelCount = 0
    private var encoding = C.ENCODING_INVALID
    private var configuredFormat = AudioFormat.NOT_SET
    private var outputBuffer = AudioProcessor.EMPTY_BUFFER
    private var reusableOutputBuffer = AudioProcessor.EMPTY_BUFFER
    private var inputEnded = false
    private var cachedGainsDb: List<Float> = emptyList()
    private var coefficients: Array<Coefficients> = emptyArray()
    private var preampGain = 1f
    private var filterStates: Array<Array<FilterState>> = emptyArray()
    private var shortSamples = ShortArray(0)
    private var floatSamples = FloatArray(0)

    override fun configure(inputAudioFormat: AudioFormat): AudioFormat {
        val supportedEncoding =
            inputAudioFormat.encoding == C.ENCODING_PCM_16BIT ||
                inputAudioFormat.encoding == C.ENCODING_PCM_FLOAT
        if (
            !supportedEncoding ||
            inputAudioFormat.sampleRate <= 0 ||
            inputAudioFormat.channelCount <= 0
        ) {
            configuredFormat = AudioFormat.NOT_SET
            return configuredFormat
        }

        if (
            sampleRateHz != inputAudioFormat.sampleRate ||
            channelCount != inputAudioFormat.channelCount ||
            encoding != inputAudioFormat.encoding
        ) {
            sampleRateHz = inputAudioFormat.sampleRate
            channelCount = inputAudioFormat.channelCount
            encoding = inputAudioFormat.encoding
            cachedGainsDb = emptyList()
            filterStates = emptyArray()
        }
        configuredFormat = inputAudioFormat
        return configuredFormat
    }

    override fun isActive(): Boolean = configuredFormat != AudioFormat.NOT_SET

    override fun queueInput(inputBuffer: ByteBuffer) {
        if (!isActive() || !inputBuffer.hasRemaining()) {
            return
        }

        val input = inputBuffer.slice().order(ByteOrder.LITTLE_ENDIAN)
        inputBuffer.position(inputBuffer.limit())
        val settings = SoftwareEqualizer.snapshot()
        if (!settings.enabled || settings.bandGainsDb.all { it == 0f }) {
            if (cachedGainsDb.isNotEmpty()) resetFilterStates()
            passThrough(input)
            return
        }

        val bytesPerSample =
            if (encoding == C.ENCODING_PCM_16BIT) Short.SIZE_BYTES else Float.SIZE_BYTES
        if (input.remaining() % bytesPerSample != 0) {
            passThrough(input)
            return
        }
        prepareFilters(settings.bandGainsDb)

        val byteCount = input.remaining()
        val output = replaceOutputBuffer(byteCount)
        if (encoding == C.ENCODING_PCM_16BIT) {
            processPcm16(input, output, byteCount / Short.SIZE_BYTES)
        } else {
            processPcmFloat(input, output, byteCount / Float.SIZE_BYTES)
        }
        // Typed buffer views have their own positions, so advance the parent.
        output.position(byteCount)
        output.flip()
    }

    // Transfer a whole buffer at once rather than individually accessing direct
    // memory for each sample. Each channel has independent filter state; walking
    // it in order removes the per-sample channel modulo and encoding branch.
    private fun processPcm16(input: ByteBuffer, output: ByteBuffer, count: Int) {
        if (shortSamples.size < count) shortSamples = ShortArray(count)
        val samples = shortSamples
        input.asShortBuffer().get(samples, 0, count)
        val bands = coefficients
        val gain = preampGain
        for (channel in 0 until channelCount) {
            val states = filterStates[channel]
            var index = channel
            while (index < count) {
                // PCM16 is always finite; no boxed Float or finite check is needed.
                val sample = filterSample((samples[index] / 32_768f) * gain, states, bands)
                samples[index] = (sample.coerceIn(-1f, 1f) * 32_767f)
                    .roundToInt().toShort()
                index += channelCount
            }
        }
        output.asShortBuffer().put(samples, 0, count)
    }

    private fun processPcmFloat(input: ByteBuffer, output: ByteBuffer, count: Int) {
        if (floatSamples.size < count) floatSamples = FloatArray(count)
        val samples = floatSamples
        input.asFloatBuffer().get(samples, 0, count)
        val bands = coefficients
        val gain = preampGain
        for (channel in 0 until channelCount) {
            val states = filterStates[channel]
            var index = channel
            while (index < count) {
                val value = samples[index]
                val sample = filterSample((if (value.isFinite()) value else 0f) * gain, states, bands)
                samples[index] = sample.coerceIn(-1f, 1f)
                index += channelCount
            }
        }
        output.asFloatBuffer().put(samples, 0, count)
    }

    // The five bands are fixed by the equalizer contract. Keep their order and
    // eliminate a dynamic loop in the realtime PCM path.
    private fun filterSample(
        input: Float,
        states: Array<FilterState>,
        bands: Array<Coefficients>,
    ): Float {
        val low = states[0].process(bands[0], input)
        val lowMid = states[1].process(bands[1], low)
        val mid = states[2].process(bands[2], lowMid)
        val highMid = states[3].process(bands[3], mid)
        return states[4].process(bands[4], highMid)
    }
    override fun queueEndOfStream() {
        inputEnded = true
    }

    override fun getOutput(): ByteBuffer {
        val output = outputBuffer
        outputBuffer = AudioProcessor.EMPTY_BUFFER
        return output
    }

    override fun isEnded(): Boolean = inputEnded && !outputBuffer.hasRemaining()

    override fun flush() {
        outputBuffer = AudioProcessor.EMPTY_BUFFER
        inputEnded = false
        resetFilterStates()
    }

    override fun reset() {
        flush()
        reusableOutputBuffer = AudioProcessor.EMPTY_BUFFER
        shortSamples = ShortArray(0)
        floatSamples = FloatArray(0)
        configuredFormat = AudioFormat.NOT_SET
        sampleRateHz = 0
        channelCount = 0
        encoding = C.ENCODING_INVALID
        cachedGainsDb = emptyList()
        coefficients = emptyArray()
        preampGain = 1f
        filterStates = emptyArray()
    }

    private fun prepareFilters(gainsDb: List<Float>) {
        if (filterStates.size != channelCount) {
            filterStates = Array(channelCount) {
                Array(EQUALIZER_BAND_COUNT) { FilterState() }
            }
        }
        if (cachedGainsDb == gainsDb) {
            return
        }
        // Filter state is kept so that moving a slider does not produce a click.
        cachedGainsDb = gainsDb.toList()
        coefficients = Array(EQUALIZER_BAND_COUNT) { bandIndex ->
            createCoefficients(frequenciesHz[bandIndex], gainsDb[bandIndex], sampleRateHz)
        }
        // Lowers the input by the largest boost so that boosted bands keep headroom.
        preampGain = 10.0.pow(-maxOf(0f, gainsDb.max()) / 20.0).toFloat()
    }

    private fun createCoefficients(
        centerFrequencyHz: Float,
        gainDb: Float,
        sampleRate: Int,
    ): Coefficients {
        val frequency = minOf(centerFrequencyHz, sampleRate * 0.45f)
        val omega = (2.0 * PI * frequency / sampleRate).toFloat()
        val alpha = sin(omega) / (2f * 0.70710677f)
        val amplitude = 10.0.pow(gainDb / 40.0).toFloat()
        val cosine = cos(omega)
        val a0 = 1f + alpha / amplitude
        return Coefficients(
            b0 = (1f + alpha * amplitude) / a0,
            b1 = (-2f * cosine) / a0,
            b2 = (1f - alpha * amplitude) / a0,
            a1 = (-2f * cosine) / a0,
            a2 = (1f - alpha / amplitude) / a0,
        )
    }

    /**
     * Copies the samples unchanged into this processor's own buffer. The input
     * cannot be handed back as output: queueInput marks it consumed, so the
     * decoder reuses that memory for the next chunk while the audio track may
     * still be playing the previous one, which garbles the sound.
     */
    private fun passThrough(input: ByteBuffer) {
        val output = replaceOutputBuffer(input.remaining())
        output.put(input)
        output.flip()
    }

    private fun replaceOutputBuffer(size: Int): ByteBuffer {
        if (reusableOutputBuffer.capacity() < size) {
            reusableOutputBuffer =
                ByteBuffer.allocateDirect(size).order(ByteOrder.LITTLE_ENDIAN)
        } else {
            reusableOutputBuffer.clear()
        }
        outputBuffer = reusableOutputBuffer
        return reusableOutputBuffer
    }

    private fun resetFilterStates() {
        if (filterStates.isNotEmpty()) {
            filterStates.forEach { channelFilters ->
                channelFilters.forEach(FilterState::reset)
            }
        }
        cachedGainsDb = emptyList()
    }

    private data class Coefficients(
        val b0: Float,
        val b1: Float,
        val b2: Float,
        val a1: Float,
        val a2: Float,
    )

    private class FilterState {
        private var z1 = 0f
        private var z2 = 0f

        fun process(coefficients: Coefficients, input: Float): Float {
            val output = coefficients.b0 * input + z1
            z1 = coefficients.b1 * input - coefficients.a1 * output + z2
            z2 = coefficients.b2 * input - coefficients.a2 * output
            return output
        }

        fun reset() {
            z1 = 0f
            z2 = 0f
        }
    }
}
