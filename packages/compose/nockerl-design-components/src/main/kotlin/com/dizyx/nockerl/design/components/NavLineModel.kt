package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.MotionDurationScale
import kotlinx.coroutines.flow.first
import kotlin.coroutines.coroutineContext
import kotlin.math.min

/** What stands on the line. */
@Immutable
internal data class NavSign(
    val kind: NavSignKind,
    val stop: NockerlNavStop,
    /** What one sees when it has no icon. */
    val letters: String = "",
    /** The project of a session, for a screen reader. */
    val project: String? = null,
) {
    val id: String get() = stop.id

    /** How much it says that somebody has to go there. */
    val weight: NavWeight
        get() =
            when {
                stop.mark == NockerlNavMark.ASKS -> NavWeight.ASKS
                stop.mark == NockerlNavMark.FAILED -> NavWeight.FAILED
                stop.works -> NavWeight.WORKS
                stop.mark == NockerlNavMark.NEW || stop.count > 0 -> NavWeight.NEW
                else -> NavWeight.SLEEPS
            }
}

/** What a sign stands for, and how much of the line is free before and behind its middle. */
internal enum class NavSignKind(
    val free: Double,
) {
    LOGO(20.0),

    /** The open project, when it stands in front of its sessions. It only says whose sessions they are. */
    HEAD(15.0),
    SESSION(15.0),
    PROJECT(15.0),
    DOTS(12.0),
    PLACE(16.0),
}

/** These two are always there. No app has such an id. */
internal val NAV_LOGO = NavSign(NavSignKind.LOGO, NockerlNavStop("nockerl:logo", "Nockerl"))
internal val NAV_DOTS = NavSign(NavSignKind.DOTS, NockerlNavStop("nockerl:dots", "All projects"))

/** Everything that the app has given, with letters for whoever has none. */
internal fun navSigns(
    project: NockerlNavStop,
    sessions: List<NockerlNavStop>,
    others: List<NockerlNavStop>,
    places: List<NockerlNavStop>,
): OnNavLine<NavSign> {
    fun signs(
        stops: List<NockerlNavStop>,
        kind: NavSignKind,
        whose: LettersOf,
        inside: String? = null,
    ): List<NavSign> {
        val letters = lettersOf(stops.map { it.name }, whose, own = stops.map { it.letters })
        return stops.zip(letters) { stop, own -> NavSign(kind, stop, own, inside) }
    }

    val projects = signs(listOf(project) + others, NavSignKind.PROJECT, LettersOf.PROJECTS)
    val head = projects.first()
    return OnNavLine(
        head = if (sessions.isEmpty()) head else head.copy(kind = NavSignKind.HEAD),
        sessions = signs(sessions, NavSignKind.SESSION, LettersOf.SESSIONS, inside = project.name),
        others = projects.drop(1),
        places = signs(places, NavSignKind.PLACE, LettersOf.PROJECTS),
    )
}

/** Where everything on the line has to stand on a screen of this size. All of it in dp from the edges of the screen. */
@Immutable
internal data class NavLineRoom(
    val shape: NavLineShape,
    val width: Double,
    val height: Double,
    /** Where the line is: so far from the side, or from the top. */
    val base: Double,
    /** Where the page begins. */
    val strip: Double,
    /** How much larger the signs are, with large letters. */
    val grown: Double,
    /** The middle of each sign, along the line. */
    val at: Map<String, Double>,
    /** Whoever has no room. */
    val hidden: List<NavSign>,
) {
    fun placeOf(id: String): Double = at[id] ?: at.getValue(NAV_DOTS.id)

    fun isSameScreenAs(other: NavLineRoom): Boolean =
        copy(at = emptyMap(), hidden = emptyList()) == other.copy(at = emptyMap(), hidden = emptyList())
}

/** A sign on the line, also while it comes or goes. */
@Stable
internal class NavSignState(
    sign: NavSign,
) {
    var sign by mutableStateOf(sign)

    /** Whether the app still has it. */
    var isThere = true

    /** Whether one sees it, and its ring. */
    var isSeen by mutableStateOf(true)
    var hasRing by mutableStateOf(false)

    /** Where it stands, how much of it is there, and how much of its ring. */
    val along = Moving(0.0)
    val part = Moving(0.0)
    val ring = Moving(0.0)

    /** How much of the line is free before and behind its middle. The ring needs a little more than letters. */
    val free: Double get() = part.at * (sign.kind.free + ring.at * (AROUND_RING - sign.kind.free))

    fun step(
        goal: Double?,
        works: Boolean,
    ) {
        if (goal != null) along.step(goal, NAV_RUNS_ALONG)
        part.step(if (goal != null) 1.0 else 0.0, if (goal != null) COMES else GOES)
        ring.step(if (works) 1.0 else 0.0, COMES)
        hasRing = works || ring.at > 0.01
    }

    fun isStill(
        goal: Double?,
        works: Boolean,
    ): Boolean =
        (goal == null || along.isStill(goal, close = 0.05)) &&
            part.isStill(if (goal != null) 1.0 else 0.0) &&
            ring.isStill(if (works) 1.0 else 0.0)

    fun rest(
        goal: Double?,
        works: Boolean,
    ) {
        if (goal != null) along.rest(goal)
        part.rest(if (goal != null) 1.0 else 0.0)
        ring.rest(if (works) 1.0 else 0.0)
        isSeen = goal != null
        hasRing = works
    }
}

/**
 * The line and its signs, and where all of them are right now. **One clock moves everything.** Whoever draws or places
 * something reads [frame], and nothing is composed or measured meanwhile.
 */
@Stable
internal class NavLineModel(
    on: OnNavLine<NavSign>,
    open: String,
) {
    /** From the beginning of the line to its end. Whoever goes stays in here until nobody sees him any more. */
    val signs = mutableStateListOf<NavSignState>()

    var open by mutableStateOf(open)
        private set

    /** Where everything has to stand. */
    var room by mutableStateOf<NavLineRoom?>(null)
        private set

    var frame by mutableLongStateOf(0L)
        private set

    /** Where the peak is, along the line. */
    val peak = Moving(0.0)

    init {
        show(on, open)
    }

    /** Takes over what the app says. */
    fun show(
        on: OnNavLine<NavSign>,
        open: String,
    ) {
        this.open = open
        val now = on.fromStart()
        val ids = now.mapTo(mutableSetOf()) { it.id }
        for (state in signs) state.isThere = state.sign.id in ids
        signs.removeAll { !it.isThere && !it.isSeen }
        var place = 0
        for (sign in now) {
            val at = signs.indexOfFirst { it.sign.id == sign.id }
            if (at < 0) {
                signs.add(place++, NavSignState(sign).also { it.isSeen = room == null })
            } else {
                signs[at].sign = sign
                place = maxOf(place, at + 1)
            }
        }
    }

    /**
     * Called with each measurement. A new sign grows where it stands, and the others make room for it. On another screen,
     * for example after somebody has opened his Fold, everything is at its new place at once.
     */
    fun stands(now: NavLineRoom) {
        val before = room
        if (now == before) return
        room = now
        if (before == null || !now.isSameScreenAs(before)) return rest()
        for (state in signs) {
            val goal = now.at[state.sign.id] ?: continue
            if (!state.isSeen) state.along.rest(goal)
            state.isSeen = true
        }
    }

    /** Runs for as long as the line is on the screen, and only works while something has to move. */
    suspend fun live() {
        while (true) {
            snapshotFlow { isStill() }.first { !it }
            var last: Long? = null
            var left = 0.0
            while (!isStill()) {
                val speed = coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f
                if (speed == 0f) break
                withFrameNanos { now ->
                    // After a pause it goes on from where it was.
                    left += min(LONGEST, (now - (last ?: now)) / 1_000_000.0 / speed)
                    while (left >= 1) {
                        step()
                        left--
                    }
                    last = now
                    frame++
                }
            }
            withFrameNanos { rest() }
        }
    }

    private fun isStill(): Boolean {
        val room = room ?: return true
        return peak.isStill(room.placeOf(open), close = 0.05) &&
            signs.all { it.isStill(room.at[it.sign.id], showsRing(it)) }
    }

    /** One thousandth of a second further. */
    private fun step() {
        val room = room ?: return
        peak.step(room.placeOf(open), NAV_RUNS_ALONG)
        for (state in signs) state.step(room.at[state.sign.id], showsRing(state))
    }

    /** Everything is where it has to be. */
    private fun rest() {
        val room = room ?: return
        peak.rest(room.placeOf(open))
        for (state in signs) state.rest(room.at[state.sign.id], showsRing(state))
        signs.removeAll { !it.isThere }
        frame++
    }

    /** Not around the open one: there, the page says it. And the head only says whose sessions they are. */
    private fun showsRing(state: NavSignState): Boolean =
        state.sign.run { stop.works && id != open && kind != NavSignKind.HEAD }
}

/** Everything on the line, in its order. */
private fun OnNavLine<NavSign>.fromStart(): List<NavSign> =
    listOf(NAV_LOGO, head) + sessions + others + NAV_DOTS + places

/** So much is free around a ring: the line ends in the middle of its edge. */
private const val AROUND_RING = 17.75

/** One picture is never longer than that, in thousandths of a second. */
private const val LONGEST = 64.0
