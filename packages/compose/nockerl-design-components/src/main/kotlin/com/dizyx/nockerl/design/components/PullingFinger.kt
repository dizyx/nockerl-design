package com.dizyx.nockerl.design.components

/**
 * A finger that pulls something down, and when that closes it: far enough, or thrown. It is the same for the filter of a
 * page and for a window, and the web has the same numbers.
 *
 * @param y where he has taken it, in pixels.
 * @param since when that was, in milliseconds.
 */
internal class PullingFinger(
    private var y: Float,
    private var since: Long,
) {
    /** In pixels for each millisecond. */
    private var speed = 0f

    fun moves(
        to: Float,
        now: Long,
    ) {
        if (now > since) speed = (to - y) / (now - since)
        y = to
        since = now
    }

    /**
     * Whether it closes when he lets go [now].
     *
     * @param down how far it is below its place, in pixels.
     * @param density so many pixels has a dp.
     */
    fun closes(
        down: Float,
        now: Long,
        density: Float,
    ): Boolean = down > FAR * density || speed > FAST * density && now - since < RESTS

    private companion object {
        /** So far down it closes, or when somebody is that fast. In dp, and in dp for each millisecond. */
        const val FAR = 80f
        const val FAST = 0.5f

        /** Whoever has stopped before he lets go has not thrown it. */
        const val RESTS = 80L
    }
}
