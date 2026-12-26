package com.doublesymmetry.kotlinaudio.audio

import com.google.android.exoplayer2.C
import com.google.android.exoplayer2.audio.AudioProcessor
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assume.assumeTrue
import org.junit.Test

class EqualizerRegressionTest {
    @After
    fun resetSettings() {
        SoftwareEqualizer.update(false, List(EQUALIZER_BAND_COUNT) { 0f })
    }

    @Test
    fun syntheticPcmMatchesOriginalEqualizerAcrossFormatsAndGainChanges() {
        val digest = MessageDigest.getInstance("SHA-256")
        val processor = SoftwareEqualizerAudioProcessor()
        for (channels in listOf(1, 2, 6)) {
            for (sampleRate in listOf(44_100, 48_000)) {
                for (encoding in listOf(C.ENCODING_PCM_16BIT, C.ENCODING_PCM_FLOAT)) {
                    processor.reset()
                    processor.configure(AudioProcessor.AudioFormat(sampleRate, channels, encoding))
                    val width = if (encoding == C.ENCODING_PCM_16BIT) 2 else 4
                    val gains = listOf(
                        listOf(2f, 3f, 1f, 2f, 2f),
                        listOf(12f, -7f, 0f, 3f, -4f),
                        listOf(0f, 0f, 0f, 0f, 0f),
                        listOf(-2f, 1f, 4f, -8f, 6f),
                    )
                    var rng = 17
                    gains.forEachIndexed { gainIndex, bands ->
                        SoftwareEqualizer.update(gainIndex != 2, bands)
                        for (frames in listOf(1, 17, 257, 1024, 31)) {
                            val count = frames * channels
                            val input = ByteBuffer.allocateDirect(count * width + width)
                                .order(ByteOrder.LITTLE_ENDIAN)
                            input.position(width) // exercise a nonzero input position
                            repeat(count) { index ->
                                rng = rng * 1664525 + 1013904223
                                val sample = (rng ushr 16).toShort()
                                if (width == 2) input.putShort(sample)
                                else input.putFloat(
                                    when (index % 97) {
                                        0 -> Float.NaN
                                        1 -> Float.POSITIVE_INFINITY
                                        2 -> Float.NEGATIVE_INFINITY
                                        else -> sample / 32768f
                                    },
                                )
                            }
                            input.flip()
                            input.position(width)
                            processor.queueInput(input)
                            assertEquals(input.limit(), input.position())
                            val output = processor.getOutput()
                            val bytes = ByteArray(count * width)
                            assertEquals(bytes.size, output.remaining())
                            output.get(bytes)
                            digest.update(bytes)
                        }
                        if (gainIndex == 1) processor.flush()
                    }
                }
            }
        }
        processor.reset()
        val hash = digest.digest().joinToString("") { "%02x".format(it) }
        assertEquals("4adfd01ea2f23a013807f2bef8a2fefff2462981e5ccad11f03635865300ea06", hash)
    }

    @Test
    fun benchmarkPcm16AcousticProfile() {
        assumeTrue(System.getenv("MYMUSIC_EQ_BENCHMARK") == "1")
        val processor = SoftwareEqualizerAudioProcessor()
        SoftwareEqualizer.update(true, listOf(2f, 3f, 1f, 2f, 2f))
        processor.configure(AudioProcessor.AudioFormat(44_100, 2, C.ENCODING_PCM_16BIT))
        val sampleCount = 2048
        val input = ByteBuffer.allocateDirect(sampleCount * 2).order(ByteOrder.LITTLE_ENDIAN)
        var seed = 113
        repeat(sampleCount) {
            seed = seed * 1664525 + 1013904223
            input.putShort((seed ushr 16).toShort())
        }
        input.flip()
        var checksum = 0L
        fun process(chunks: Int) {
            repeat(chunks) {
                input.rewind()
                processor.queueInput(input)
                val output = processor.getOutput().order(ByteOrder.LITTLE_ENDIAN)
                checksum += output.getShort((it % sampleCount) * 2)
            }
        }
        repeat(3) { process(1_200) }
        val times = List(7) {
            val start = System.nanoTime()
            process(1_200)
            (System.nanoTime() - start) / 1_000_000.0
        }
        println("EQ_BENCHMARK_MS=${times.joinToString(",")}; MEDIAN=${times.sorted()[3]}; CHECKSUM=$checksum")
        processor.reset()
    }
}
