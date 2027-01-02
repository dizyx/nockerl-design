package com.dizyx.nockerl.design.components

import androidx.compose.runtime.ProvidableCompositionLocal
import androidx.compose.runtime.Stable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect

/**
 * Sends waves through every [NockerlFacetedBackground] on the screen.
 *
 * One instance is provided for the whole app through [LocalNockerlWaves]. [NockerlChatInput] calls
 * [sent] by itself when somebody sends a message, so an app only calls [answer] when a reply
 * arrives. Without an explicit place in the window, a wave begins at the message box that somebody
 * used last (or the only one on screen), and without any message box it begins at the lower edge of
 * each ground.
 */
@Stable
class NockerlWaves {
    private val boxes = LinkedHashMap<Any, BoxEntry>()
    private var lastUsedId: Any? = null
    private val listeners = ArrayList<WaveListener>()

    /** Sends the wave of a message that was just sent. [at] is the origin in window pixels, or `null` for the default place. */
    fun sent(at: Offset? = null) {
        val origin =
            at ?: activeBox()?.let { box ->
                Offset(box.bounds.left + box.bounds.width * SENT_WIDTH_FRACTION, box.bounds.top)
            }
        dispatch(WaveEvent(origin, SENT_WIDTH_FRACTION, SENT_STRENGTH))
    }

    /** Sends the wave of an incoming answer. [at] is the origin in window pixels, or `null` for the default place. */
    fun answer(at: Offset? = null) {
        val origin =
            at ?: activeBox()?.let { box ->
                Offset(
                    box.bounds.left + box.bounds.width * ANSWER_WIDTH_FRACTION,
                    box.bounds.top - ANSWER_ABOVE_DP * box.density,
                )
            }
        dispatch(WaveEvent(origin, ANSWER_WIDTH_FRACTION, ANSWER_STRENGTH))
    }

    internal fun sentFrom(id: Any) {
        markUsed(id)
        val box = boxes[id]
        if (box != null) {
            sent(Offset(box.bounds.left + box.bounds.width * SENT_WIDTH_FRACTION, box.bounds.top))
        } else {
            sent()
        }
    }

    internal fun registerBox(
        id: Any,
        bounds: Rect,
        density: Float,
    ) {
        boxes[id] = BoxEntry(bounds, density)
    }

    internal fun unregisterBox(id: Any) {
        boxes.remove(id)
        if (lastUsedId === id) lastUsedId = null
    }

    internal fun markUsed(id: Any) {
        if (boxes.containsKey(id)) lastUsedId = id
    }

    internal fun addListener(listener: WaveListener) {
        if (!listeners.contains(listener)) listeners.add(listener)
    }

    internal fun removeListener(listener: WaveListener) {
        listeners.remove(listener)
    }

    private fun activeBox(): BoxEntry? {
        val last = lastUsedId?.let { boxes[it] }
        if (last != null) return last
        return if (boxes.size == 1) boxes.values.first() else null
    }

    private fun dispatch(event: WaveEvent) {
        for (i in 0 until listeners.size) {
            listeners[i].onWave(event)
        }
    }

    private class BoxEntry(
        val bounds: Rect,
        val density: Float,
    )

    internal class WaveEvent(
        val windowPosition: Offset?,
        val widthFraction: Float,
        val much: Double,
    )

    internal fun interface WaveListener {
        fun onWave(event: WaveEvent)
    }

    private companion object {
        const val SENT_WIDTH_FRACTION = 0.8f
        const val ANSWER_WIDTH_FRACTION = 0.1f
        const val ANSWER_ABOVE_DP = 60f
        const val SENT_STRENGTH = 1.0
        const val ANSWER_STRENGTH = 0.7
    }
}

private val DefaultNockerlWaves = NockerlWaves()

/**
 * The shared [NockerlWaves] channel for the app. Read `LocalNockerlWaves.current` to trigger a wave
 * when an answer arrives, without needing to provide anything at the root.
 */
val LocalNockerlWaves: ProvidableCompositionLocal<NockerlWaves> =
    staticCompositionLocalOf { DefaultNockerlWaves }
