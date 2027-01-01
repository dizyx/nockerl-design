package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/*
 * A project on the line that somebody holds: its sign, or with all names at the side its whole row. The numbers come first,
 * and they are the ones of the web: how far the line bends after it, when it is off the line, and in which order the projects
 * are when he lets go.
 */

/** So long a finger stays on a project until that comes up, in thousandths of a second. */
internal const val HOLDS_AFTER = 360L

/** What a finger feels when something lifts into it, and each time the others make room. */
internal val HOLD_LIFTS_FEEL = HapticFeedbackType.LongPress
internal val HOLD_MOVES_FEEL = HapticFeedbackType.SegmentFrequentTick

/** So much larger it is then. */
internal const val HELD_GROWS = 0.2

/** So far away from the line, letting go takes it off. */
private const val OFF = 84.0

/** The line bends after it like a string, as far as the lower edge of the sign. Too far out, it snaps back. */
private const val BENDS_FROM = 30.0
private const val HALF_A_SIGN = 26.0
private const val BENDS_MOST = 150.0
private const val SNAPS_AT = 190.0

internal fun isOffAt(away: Double): Boolean = away > OFF

internal fun bendAt(away: Double): Double =
    if (away > BENDS_FROM && away < SNAPS_AT) min(away - HALF_A_SIGN, BENDS_MOST) else 0.0

/** The projects with this one at place [to] of those that are [seen]. Whoever is not seen keeps his place among the others. */
internal fun placedAt(
    ids: List<String>,
    seen: List<String>,
    id: String,
    to: Int,
): List<String> {
    val (from, others) = seen.indexOf(id) to seen - id
    if (from < 0 || others.isEmpty() || from == to) return ids
    val rest = ids - id
    val at = others.getOrNull(to)?.let(rest::indexOf) ?: (rest.indexOf(others.last()) + 1)
    return rest.take(at) + id + rest.drop(at)
}

/**
 * The projects as they are when somebody lets go so far [along] the line. The one that is off comes last, so that the others
 * close up.
 *
 * @param at where everybody stands who has a place on the line.
 */
internal fun orderAt(
    ids: List<String>,
    at: Map<String, Double>,
    id: String,
    along: Double,
    isOff: Boolean,
): List<String> {
    val seen = ids.filter { it in at }
    val nearest = seen.indices.minByOrNull { abs(at.getValue(seen[it]) - along) } ?: return ids
    return placedAt(ids, seen, id, to = if (isOff) seen.lastIndex else nearest)
}

/** A row goes no farther than to the first place, or to the last one. */
internal fun rowAt(
    ids: List<String>,
    at: Map<String, Double>,
    along: Double,
): Double {
    val spots = ids.mapNotNull { at[it] }
    return along.coerceIn(spots.min(), spots.max())
}

/** Where everybody stands in another [order]. The places on the line stay the same. */
internal fun placesIn(
    order: List<String>,
    at: Map<String, Double>,
): Map<String, Double> {
    val seen = order.filter { it in at }
    return at + seen.zip(seen.map(at::getValue).sorted())
}

/** A project in somebody's hand, and what it means that his finger is there. */
internal data class NavHeld(
    val state: NavSignState,
    /** Where the finger is: along the line, and away from it, toward the page. */
    val at: NavLinePoint,
    /** All projects as they are when he lets go here. */
    val order: List<String>,
    /** Letting go here takes it off the line. */
    val isOff: Boolean,
    /** The whole row is up, with its name. It only goes along the line. */
    val isRow: Boolean,
) {
    val id: String get() = state.sign.id
}

/** Where a project is now that somebody has moved without a finger, and what a screen reader says then: "Pond, 3 of 8". */
internal class NavMoved(
    val place: Int,
    val says: String,
)

/**
 * What somebody holds, the line behind it, and the order that he wants. It asks the [model] for everything else.
 *
 * @param onMove called with the ids of all projects when he has let go of one at another place.
 */
@Stable
internal class NavLineHold(
    private val model: NavLineModel,
    private val onMove: (List<String>) -> Unit,
) {
    private var held by mutableStateOf<NavHeld?>(null)

    /** The one that he holds, and whether letting go takes it off the line. Only the clock reads more than these two. */
    val id: String? by derivedStateOf { held?.id }
    val isOff: Boolean by derivedStateOf { held?.isOff == true }

    /** Where that sign is, seen from the others. After he has let go, the hint goes there. */
    var hint = NavLinePoint(0.0, 0.0)
        private set

    /** The order that he wants. It stays until the app has another one than before, or until everybody is at his place. */
    private var order by mutableStateOf<List<String>?>(null)

    /** Where his finger is, and how far below the middle of the row it has come down. */
    private var finger = NavLinePoint(0.0, 0.0)
    private var below = 0.0

    /** From the finger to where the sign was, in the first moment. So it comes to the finger, and does not jump there. */
    private val caught = Moving(0.0)
    private var from = NavLinePoint(0.0, 0.0)

    /** How deep the peak at the open sign is, and the same for the line behind another one that he holds, with its place. */
    private val own = Moving(NAV_PEAK_DEEP)
    private val behind = Moving(0.0)
    private val behindAt = Moving(0.0)
    val peak: Double get() = own.at
    val bend: Double get() = behind.at
    val bendsAt: Double get() = behindAt.at

    private val ids: List<String> get() = model.on.projects.map { it.id }

    /** All projects that have a place on the line. */
    val seen: List<String> get() = model.room?.let { room -> ids.filter { it in room.at } }.orEmpty()

    /** Whether this one is in his hand and off the line. Then there is nothing any more that a peak could point from. */
    fun hasOff(id: String?): Boolean = held?.let { it.isOff && it.id == id } == true

    /** The same room, with everybody at his place in the order that somebody wants. */
    fun inOrder(room: NavLineRoom): NavLineRoom = order?.let { room.copy(at = placesIn(it, room.at)) } ?: room

    /** The project that a finger can take there: its sign, or with all names at the side its whole row, but not the x there. */
    fun projectAt(point: NavLinePoint): NavSignState? {
        val room = model.room ?: return null
        val (isSide, isRow) = (room.shape == NavLineShape.SIDE) to model.isOut
        if (model.isAll || isRow && !(isSide && model.canMove)) return null
        val half = NAV_PITCH * room.screen.grown / 2
        val away = point.away - room.besideLine

        fun NavSignState.reaches(): Double =
            if (isRow) room.outBase - room.base - (if (model.hasCross(sign)) FOR_CROSS else 0.0) else half
        return model.signs.firstOrNull {
            (model.canMove || model.canClose(it.sign)) &&
                it.sign.kind == NavSignKind.PROJECT &&
                it.sign.id in room.at &&
                abs(it.along.at - point.along) < half &&
                away > -half &&
                away < it.reaches()
        }
    }

    /**
     * A finger has come [down] on this project and stayed there, so that comes up.
     *
     * @return what the finger feels.
     */
    fun take(
        state: NavSignState,
        down: NavLinePoint,
        now: NavLinePoint,
    ): HapticFeedbackType? {
        val room = model.room ?: return null
        below = down.along - state.along.at
        finger = now
        val next = meaning(state) ?: return null
        from = NavLinePoint(state.along.at - next.at.along, state.away.at - (next.at.away - room.besideLine))
        caught.rest(1.0)
        if (behind.at < FLAT) behindAt.rest(state.along.at)
        show(next)
        return HOLD_LIFTS_FEEL
    }

    /** The finger is there now. @return what it feels of that. */
    fun goTo(point: NavLinePoint): HapticFeedbackType? {
        val before = held ?: return null
        finger = point
        val next = meaning(before.state) ?: return null
        show(next)
        return when {
            next.isOff != before.isOff -> HapticFeedbackType.GestureThresholdActivate
            next.order != before.order -> HOLD_MOVES_FEEL
            else -> null
        }
    }

    /** He has let go of it. What he has not done himself puts it back, and so does Escape. */
    fun letGo(isTakenBack: Boolean) {
        val now = held ?: return
        held = null
        val isMoved = !isTakenBack && !now.isOff && now.order != ids
        order = now.order.takeIf { isMoved }
        if (isMoved) {
            onMove(now.order)
        } else if (!isTakenBack && now.isOff) {
            model.close(now.state.sign)
        }
    }

    /** Puts it back to where it was. */
    fun putBack() = letGo(isTakenBack = true)

    /** The app has changed something, so the same finger counts again. A project that has no place any more is gone. */
    fun looksAgain() {
        val now = held ?: return
        meaning(now.state)?.let(::show) ?: putBack()
    }

    /** What it means that the finger is there, or nothing when nobody can hold that project any more. */
    private fun meaning(state: NavSignState): NavHeld? {
        val (id, room) = state.sign.id to (model.room ?: return null)
        val ids = ids.takeIf { id in it && id in room.at } ?: return null
        val at =
            if (model.isOut) NavLinePoint(rowAt(ids, room.at, finger.along - below), away = room.besideLine) else finger
        val isOff = model.canClose(state.sign) && isOffAt(at.away)
        val order = if (model.canMove || isOff) orderAt(ids, room.at, id, at.along, isOff) else ids
        return NavHeld(state, at, order, isOff, isRow = model.isOut)
    }

    private fun show(next: NavHeld) {
        held = next
        order = next.order
        next.state.isRow = next.isRow
        follow()
        model.redraws()
    }

    /** The one in his hand is where his finger is. */
    private fun follow() {
        val (state, at) = held ?: return
        state.along.rest(at.along + caught.at * from.along)
        state.away.rest(at.away - (model.room?.besideLine ?: 0.0) + caught.at * from.away)
        hint = NavLinePoint(state.along.at, state.away.at)
    }

    private val goal: Double
        get() {
            val now = held?.takeIf { it.id == model.shown } ?: return NAV_PEAK_DEEP
            return if (now.isOff) bendAt(now.at.away) else max(NAV_PEAK_DEEP, bendAt(now.at.away))
        }
    private val goalBehind: Double
        get() = held?.takeIf { it.id != model.shown }?.let { bendAt(it.at.away) } ?: 0.0

    /** Where the line bends: at the place that he gets on it. When he is off, that is where it was until then. */
    private fun placeIn(room: NavLineRoom): Double =
        held?.takeUnless { it.isOff }?.let { room.at[it.id] } ?: behindAt.at

    /** One thousandth of a second further. In this [room], everybody stands in the order that somebody wants. */
    fun step(room: NavLineRoom) {
        own.step(goal, NAV_RUNS_ALONG)
        behind.step(goalBehind, NAV_RUNS_ALONG)
        behindAt.step(placeIn(room), NAV_RUNS_ALONG)
        caught.step(0.0, NAV_RUNS_ALONG)
        follow()
    }

    fun isStill(room: NavLineRoom): Boolean =
        own.isStill(goal, close = 0.05) &&
            behind.isStill(goalBehind, close = 0.05) &&
            behindAt.isStill(placeIn(room), close = 0.05) &&
            caught.isStill(0.0)

    /** Everything is where it has to be. When the app has not taken the order until now, everybody goes back. */
    fun rest(room: NavLineRoom) {
        own.rest(goal)
        behind.rest(goalBehind)
        behindAt.rest(placeIn(room))
        caught.rest(0.0)
        follow()
        if (held == null) order = null
    }

    /** Somebody has moved a project without a finger, and the app has taken that. */
    var moved by mutableStateOf<NavMoved?>(null)
        private set

    /** The one that he wants to move, and the place where it was. */
    private var moves: Pair<String, Int>? = null

    /**
     * Puts a project one place on, for the keyboard and for a screen reader.
     *
     * @param by one place down, or up with -1.
     * @param among all that it can change its place with. Whoever is not in there keeps his own.
     * @return whether it is one that can be moved. The first and the last one stay where they are.
     */
    fun movesOn(
        id: String,
        by: Int,
        among: List<String>,
    ): Boolean {
        val place = among.indexOf(id)
        if (!model.canMove || place < 0) return false
        if (place + by in among.indices) {
            moves = id to ids.indexOf(id)
            onMove(placedAt(ids, among, id, to = place + by))
        }
        return true
    }

    /** The app has other projects now, or another order. When that is the one that somebody wanted, nobody moves. */
    fun hears() {
        if (held == null) order = null
        val (id, from) = moves ?: return
        val at = ids.indexOf(id)
        if (at < 0 || at == from) return
        moves = null
        moved = NavMoved(at, "${model.on.projects[at].stop.name}, ${at + 1} of ${ids.size}")
    }

    private companion object {
        /** So much of the end of a row belongs to its x. */
        const val FOR_CROSS = 56.0

        /** With less than that, nobody sees yet that the line bends. */
        const val FLAT = 0.5
    }
}
