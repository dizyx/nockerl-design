package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.MotionDurationScale
import kotlinx.coroutines.flow.first
import kotlin.coroutines.coroutineContext
import kotlin.math.max
import kotlin.math.min

/**
 * The line and its signs, and where all of them are right now. **One clock moves everything.** Whoever draws or places
 * something reads [frame], and nothing is composed or measured meanwhile.
 */
@Stable
internal class NavLineModel(
    all: NavSigns,
    open: String,
    beside: String?,
    staysOut: Boolean,
    private val onOpen: (String) -> Unit,
    private val onAdd: (String) -> Unit = {},
    private val onClose: (String) -> Unit = {},
    onMove: (List<String>) -> Unit = {},
    onStaysOut: (Boolean) -> Unit = {},
) {
    /** From the beginning of the line to its end. Whoever goes stays in here until nobody sees him any more. */
    val signs = mutableStateListOf<NavSignState>()

    /** What the app has given: what should be on the line, and all projects. */
    private var all by mutableStateOf(all)
    val on: OnNavLine<NavSign> get() = all.on
    val groups: List<NavGroup> get() = all.groups
    val letters: Map<String, String> get() = all.letters
    val hasPlus: Boolean get() = all.hasPlus
    val canMove: Boolean get() = all.canMove
    var open by mutableStateOf(open)
        private set

    /** Where everything has to stand. */
    var room by mutableStateOf<NavLineRoom?>(null)
        private set

    var frame by mutableLongStateOf(0L)
        private set

    /** The project that somebody holds, and the order that he wants. */
    val hold = NavLineHold(this, onMove)

    /** The same room in that order. All of them go there. */
    private val goals by derivedStateOf { room?.let(hold::inOrder) }

    /** Where the peak is without a finger, along the line. */
    private val peak = Moving(0.0)
    private val pull = NavLinePull()
    private val out = NavLineOut(staysOut, onStaysOut)

    /** The page beside the open one. */
    val second = NavLineSecond()

    /** What each page says a tap on its open name beside the names does. Keyed by page id so a leaving page never blocks the next one. */
    val abouts = mutableStateMapOf<String, NavAbout>()

    /** What the open project says a tap on its name beside the names does. */
    fun aboutOf(sign: NavSign): NavAbout? =
        abouts[shown]?.takeIf {
            sign.kind == NavSignKind.PROJECT && sign.id == shown && isOut && !isAll && room?.isBeside == true
        }

    /** The page that stands alone, or first. Where there is no room for two, that is the second one, because it came later. */
    val shown: String get() = second.id?.takeIf { room?.isBeside == false } ?: open

    /** Counts how often another screen has brought another page. */
    var swaps by mutableIntStateOf(0)
        private set

    /** Counts how often a finger has come or gone, so that the clock hears of it. */
    private var fingers by mutableIntStateOf(0)

    /** The sign that the finger is at, and whether that is far enough away from the line to say so in cyan. */
    private var touched by mutableStateOf<String?>(null)
    private var isFar by mutableStateOf(false)

    /** The one whose name stands in the peak across the top. It goes back with the line after the finger has let go. */
    var named: NavSignState? = null
        private set

    /** Where a finger has let go. The peak goes there at once, and not only when the app has opened that page. */
    private var chosen by mutableStateOf<String?>(null)

    /** The sign whose name is cyan. */
    val lit: String? get() = touched.takeIf { isFar } ?: chosen ?: leads

    /** The sign that has the peak while the list of all projects is there. */
    private val leads: String? get() = room?.leadsToAll.takeIf { isAll }

    /** Whether the line stays pulled out, with all names. */
    val isOut: Boolean get() = room?.let(out::isOut) == true

    /** Whether the list of all projects is there. */
    val isAll: Boolean get() = out.isAll

    /** Whether something of the line lies above the page. */
    val liesAbove: Boolean get() = isAll || isOut && room?.isBeside == false

    /** How far it is on its way there. Only whoever measures or composes reads this. */
    val outPart: Double get() = out.part
    val allPart: Double get() = out.allPart

    /** How high the list with all names is on a small screen. It moves there when somebody comes or goes. */
    val listHigh: Double get() = out.far

    /** Meanwhile somebody has come or gone. While a finger is on the line, nobody moves. */
    private var waits: NavLineRoom? = null

    val keys = NavLineKeys(this)

    /** The sign that a mouse stands on. */
    var hovered by mutableStateOf<String?>(null)

    /** Where a mouse is, along the line, and how much of what it does is there. */
    private var mouse = 0.0
    private var isMouseThere by mutableStateOf(false)
    private val near = Moving(0.0)

    init {
        show(all, open, beside)
    }

    /**
     * The dots with a word for what they lead to: across the top these are all names, and at the side the list with
     * whoever has no room. They have the strongest mark of all of those, and say how many things are new there.
     */
    fun dots(): NavSign {
        val hidden = room?.hidden.orEmpty().map { it.stop }
        val name = if (room?.shape == NavLineShape.TOP) "All names" else NAV_DOTS.stop.name
        val mark = hidden.mapNotNull { it.mark }.maxOrNull()
        return NAV_DOTS.copy(stop = NAV_DOTS.stop.copy(name = name, mark = mark, count = hidden.sumOf { it.count }))
    }

    /** Takes over what the app says. */
    fun show(
        all: NavSigns,
        open: String,
        beside: String?,
    ) {
        val next = beside.takeIf { it != open }
        if (open != this.open || next != second.id) chosen = null
        val isInOrder = all.on.projects.map { it.id } == on.projects.map { it.id }
        this.all = all
        if (!isInOrder) hold.hears()
        this.open = open
        second.id = next
        second.lose(shown)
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
        val (before, page) = room to shown
        val isSame = before != null && now.screen == before.screen
        waits = now.takeIf { isSame && pull.isHeld }
        if (now == before || waits != null) return
        room = now
        if (!isSame) {
            letGo(isTakenBack = true)
            hold.putBack()
            pull.rest()
            out.forget()
            rest()
            second.lose(shown)
            if (shown != page) swaps++
            return
        }
        for (state in signs) {
            val goal = now.at[state.sign.id] ?: continue
            if (!state.isSeen) state.along.rest(goal)
            state.isSeen = true
        }
        hold.looksAgain()
    }

    /** Where the line is right now. */
    fun now(room: NavLineRoom): NavLineNow =
        NavLineNow(
            base = out.base(room),
            along = pull.along(peak.at),
            pulled = pull.pulled,
            feet = pull.feet(room.shape),
            out = out.now,
            all = out.allNow,
            shape = room.shape,
            wide = room.screen.width,
            isBeside = room.isBeside,
            second = second.at,
            secondPart = second.now,
            deep = hold.peak,
            bend = hold.bend,
            bendsAt = hold.bendsAt,
        )

    /** Something has moved that no clock does. */
    fun redraws() {
        frame++
    }

    /** How much one sees of the names that stay beside their signs. */
    val namesStay: Double
        get() = room?.takeIf { it.shape == NavLineShape.SIDE }?.let { now(it).namesStay } ?: 0.0

    /**
     * How large a sign is that stands there, as in a dock: larger at the finger that pulls, or at a mouse that is only there.
     * Its neighbors are a little larger, too.
     */
    fun sizeAt(along: Double): Double {
        val grown = room?.screen?.grown ?: 1.0
        val atFinger = largeAt((along - pull.along(peak.at)) / grown) * softly(pull.pulled, 0.0, ALL_LARGE)
        val atMouse = largeAt((along - mouse) / grown) * max(0.0, near.at)
        return 1 + GROWS * max(atFinger, atMouse)
    }

    /** A mouse is there, along the line, or it has gone. */
    fun mouseAt(along: Double?) {
        if (along != null) mouse = along
        isMouseThere = along != null
        frame++
    }

    /** Somebody wants to see this page. Whatever lies above the page has done its work with that. */
    fun goTo(id: String) {
        if (id != shown) onOpen(id)
        clear()
    }

    /** A tap in the list of all projects. What is not on the line yet comes there, and the app opens it. */
    fun choose(found: NavFound) {
        if (found.kind != NavFoundKind.NEW) return goTo(found.sign.id)
        onAdd(found.sign.id)
        clear()
    }

    /** Whether somebody can take it off the line, and the tap that does it. The app opens another one then. */
    fun canClose(sign: NavSign): Boolean = all.hasCrosses && sign.kind == NavSignKind.PROJECT

    fun close(sign: NavSign) = onClose(sign.id)

    /** Whether the x stands at the end of its row. While somebody holds that, there is what goes on there again. */
    fun hasCross(sign: NavSign): Boolean = sign.id == shown && canClose(sign) && sign.id != hold.id

    /** What a tap on a sign does. At the open one there is nowhere to go, so the names come, or they go. */
    fun tap(sign: NavSign) {
        val about = aboutOf(sign)
        when {
            sign.kind == NavSignKind.PLUS -> goAll(!isAll)
            sign.kind == NavSignKind.DOTS && room?.shape == NavLineShape.SIDE -> goAll(!isAll)
            // Beside the names, the open one opens what the page says the project is, or puts it away.
            about != null -> about.toggle()
            sign.leads && sign.id != shown -> goTo(sign.id)
            else -> goOut(!isOut)
        }
    }

    /**
     * A tap on the line itself. Between two signs it brings the names. When it is out, it goes back with a tap on its peak.
     *
     * @param away how far that was from the edge of the screen.
     */
    fun tap(away: Double) {
        val room = room ?: return
        if (!isOut && !isAll) {
            goOut(true)
        } else if (away > out.base(room)) {
            pushBack()
        }
    }

    /** One step back, also when the names stand beside the page. */
    fun pushBack() = if (isAll) goAll(false) else goOut(false)

    /** Pulls the line out with all names, or pushes it back. */
    fun goOut(isOut: Boolean) {
        out.isAll = false
        out.go(isOut, room ?: return)
    }

    /** Pulls it out farther, with the list of all projects. */
    fun goAll(isAll: Boolean) {
        out.isAll = isAll
    }

    /** The id of the organization of the open project. */
    fun groupOfOpen(): String? = groups.firstOrNull { group -> group.projects.any { it.id == open } }?.id

    /** What stands in the list of all projects, see [findAll]. While it goes, everybody in it stays where he was. */
    fun find(
        words: String,
        chosen: String?,
    ): List<NavFound> {
        if (!isAll) return found
        // On a small screen, all names stand in the list that leads here.
        val hidden = room?.takeIf { it.shape == NavLineShape.SIDE }?.hidden.orEmpty()
        return findAll(words, chosen, on, groups, hidden).also { found = it }
    }

    private var found = emptyList<NavFound>()

    /** Nothing lies above the page any more. */
    fun clear() {
        out.isAll = false
        if (room?.isBeside == false) goOut(false)
    }

    /** One step back: from all projects to the names, and from the names to the page. */
    fun goBack() = if (isAll) goAll(false) else clear()

    /** A finger pushes the line back. [by] is how far, or nothing when it has let go. */
    fun push(by: Double?) {
        out.push(by, room ?: return)
        fingers++
        frame++
    }

    /** A finger begins to pull the line. */
    fun pullFrom(at: NavLinePoint) {
        pull.begin(at, peak.at)
        fingers++
    }

    /**
     * The finger that pulls the line is there now.
     *
     * @return whether it has got to another sign.
     */
    fun pullTo(at: NavLinePoint): Boolean {
        val room = room ?: return false
        if (!pull.isHeld) return false
        pull.goOn(at)
        val before = touched
        val choice = signs.filter { it.sign.canBeChosen && it.sign.stop.enabled && it.sign.id in room.at }
        touched = signAt(at.along, choice.associate { it.sign.id to it.along.at }, last = before)
        isFar = at.away >= FAR
        named = choice.firstOrNull { it.sign.id == touched }
        frame++
        return touched != null && touched != before
    }

    /**
     * The finger has let go, or it has been taken away from here. Then everything is as before. At the open sign, and
     * where there is none, the line stays pulled out, but not after a finger that has only gone along it.
     */
    fun letGo(
        isTakenBack: Boolean,
        slides: Boolean = false,
    ) {
        val room = room
        if (room == null || !pull.isHeld) return
        val end =
            if (isTakenBack) NavLineLetsGo.Back else room.shape.letsGo(pull.away, slides, touched) { it == shown }
        val staysOut = end == NavLineLetsGo.StaysOut
        if (staysOut) out.go(true, room)
        // Somebody can be gone while the finger is still there.
        chosen = (end as? NavLineLetsGo.To)?.sign?.takeIf { id -> signs.any { it.sign.id == id && it.isThere } }
        touched = null
        peak.rest(pull.along(peak.at))
        pull.letGo(room.shape, staysOut)
        fingers++
        waits?.let { stands(it) }
        val goes = chosen ?: return
        val own = listOf(NAV_DOTS, NAV_PLUS).firstOrNull { it.id == goes } ?: return goTo(goes)
        chosen = null
        tap(own)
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
                    out.tell()
                    second.tell()
                    frame++
                }
            }
            withFrameNanos { rest() }
        }
    }

    private fun isStill(): Boolean {
        val room = goals ?: return true
        fingers
        return pull.isStill() &&
            near.isStill(if (isMouseThere) 1.0 else 0.0) &&
            out.isStill(room) &&
            hold.isStill(room) &&
            second.isStill(room, stays = hold.hasOff(second.id)) &&
            (pull.isHeld || peak.isStill(goal(room), close = 0.05)) &&
            signs.all { it.isStill(room.at[it.sign.id], showsRing(it), isHeld = it.sign.id == hold.id) }
    }

    /** Where the peak belongs. When the open one is in somebody's hand and off the line, it stays where it is. */
    private fun goal(room: NavLineRoom): Double =
        if (hold.hasOff(shown)) peak.at else room.placeOf(chosen ?: leads ?: shown)

    /** One thousandth of a second further. */
    private fun step() {
        val room = goals ?: return
        pull.step()
        near.step(if (isMouseThere) 1.0 else 0.0, NAV_RUNS_ALONG)
        out.step(room)
        hold.step(room)
        second.step(room, stays = hold.hasOff(second.id))
        peak.step(goal(room), NAV_RUNS_ALONG)
        for (state in signs) state.step(room.at[state.sign.id], showsRing(state), isHeld = state.sign.id == hold.id)
    }

    /** Everything is where it has to be. */
    private fun rest() {
        val room = goals ?: return
        pull.rest()
        near.rest(if (isMouseThere) 1.0 else 0.0)
        if (!pull.isHeld) named = null
        out.rest(room)
        second.rest(room, stays = hold.hasOff(second.id))
        peak.rest(goal(room))
        // When the app has not opened that page until now, the peak goes back to the open one.
        chosen = null
        for (state in signs) state.rest(room.at[state.sign.id], showsRing(state), isHeld = state.sign.id == hold.id)
        hold.rest(room)
        signs.removeAll { !it.isThere }
        frame++
    }

    /** Whether somebody sees this page right now. */
    fun isOpen(id: String): Boolean = id == shown || id == second.id

    /** Whether this sign stands for an open page on the line: its own, or the dots/plus behind which it stands. */
    fun standsForOpen(id: String): Boolean {
        val room = room ?: return isOpen(id)
        return room.signOf(shown) == id || second.id?.let(room::signOf) == id
    }

    /** Around the open one there is only a ring when its name stands beside it. Without that, its peak says enough. */
    private fun showsRing(state: NavSignState): Boolean =
        state.sign.run { stop.works && (!isOpen(id) || isOut && room?.shape == NavLineShape.SIDE) }
}

/** Everything on the line, in its order. */
private fun OnNavLine<NavSign>.fromStart(): List<NavSign> = listOf(NAV_LOGO) + projects + NAV_DOTS + NAV_PLUS + places

/** So much larger a sign is at the finger. With more, a ring would have no room in the line across the top. */
private const val GROWS = 0.3

/** The signs come with the first part of a pull. */
private const val ALL_LARGE = 44.0

/** From here on a finger has clearly left the line, and what it is at gets cyan. */
private const val FAR = 53.0

/** One picture is never longer than that, in thousandths of a second. */
private const val LONGEST = 64.0
