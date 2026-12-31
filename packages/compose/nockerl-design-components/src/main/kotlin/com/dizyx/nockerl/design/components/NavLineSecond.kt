package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableStateSetOf
import androidx.compose.runtime.setValue

/** A second page beside the first one, and its peak. It grows at its sign, and its card comes along with it. */
@Stable
internal class NavLineSecond {
    /** What the app has given. On a narrower screen, there is no room for it beside the first one. */
    var id by mutableStateOf<String?>(null)

    /** The page that stands there, also while it goes. */
    var shown by mutableStateOf<String?>(null)
        private set

    /**
     * The pages whose place is here. Each page has only one of the two places, so that it can go from one to the other and
     * keep everything that is in it.
     */
    private val here = mutableStateSetOf<String>()

    fun has(id: String): Boolean = id in here

    /** The first place takes this page. If its card is still there, that goes without it. */
    fun lose(id: String) {
        here -= id
    }

    private val along = Moving(0.0)
    private val way = Moving(0.0)

    val at: Double get() = along.at
    val now: Double get() = way.at.coerceIn(0.0, 1.0)

    /** The same for whoever measures. */
    var part by mutableDoubleStateOf(0.0)
        private set

    private fun wanted(room: NavLineRoom): String? = id.takeIf { room.isBeside }

    /** @param stays whether its peak stays where it is, because its sign is in somebody's hand and off the line. */
    fun step(
        room: NavLineRoom,
        stays: Boolean,
    ) {
        val wanted = wanted(room)
        if (wanted != null && wanted != shown) {
            if (shown == null) along.rest(room.placeOf(wanted))
            shown = wanted
            here += wanted
        }
        shown?.takeUnless { stays }?.let { along.step(room.placeOf(it), NAV_RUNS_ALONG) }
        way.step(if (wanted != null) 1.0 else 0.0, NAV_STAYS_OUT)
    }

    fun isStill(
        room: NavLineRoom,
        stays: Boolean,
    ): Boolean {
        // When it goes, its page is there until nobody sees it any more.
        val wanted = wanted(room) ?: return way.isStill(0.0)
        val isThere = stays || along.isStill(room.placeOf(wanted), close = 0.05)
        return shown == wanted && isThere && way.isStill(1.0)
    }

    fun rest(
        room: NavLineRoom,
        stays: Boolean,
    ) {
        shown = wanted(room)
        shown?.let {
            if (!stays) along.rest(room.placeOf(it))
            here += it
        }
        way.rest(if (shown != null) 1.0 else 0.0)
        tell()
    }

    /** One picture for whoever measures, after all the steps for it. */
    fun tell() {
        part = now
    }
}
