package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.IntRect
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * One card of a page with widgets. The page puts it where it belongs, and from there it is only pushed: back to where it was
 * a moment ago.
 *
 * @param isThere it does not have to come. At first, all of them simply are there.
 */
@Stable
internal class GridCard(
    val id: String,
    isThere: Boolean,
) {
    /** Where it belongs, in pixels, and in which rows that is. */
    var box = IntRect.Zero
        private set
    private var rows = IntRange.EMPTY
    private var hasPlace = false

    /** Its number in the order that one sees. */
    var number = 0
        private set

    /** How far it still is away from its place. */
    val x = Moving(0.0)
    val y = Moving(0.0)

    /** So many thousandths of a second it waits until it comes. */
    private var waits = if (isThere) 0 else WAITS_FOR

    /** How much of it is there, from 0 to 1. */
    var seen = if (isThere) 1.0 else 0.0
        private set

    /** It is on its way out, and has no place any more. */
    var isGone = false
        private set

    /** It really exists. That is only so near the window. */
    var isMade = false

    /** While it comes and goes, it is a little smaller. */
    val large: Double get() = 1 - SMALLER_BY * (1 - seen) * (1 - seen)

    /** Whoever [glides] begins where he is. */
    fun belongsTo(
        box: IntRect,
        rows: IntRange,
        number: Int,
        glides: Boolean,
    ) {
        if (glides && hasPlace) {
            x.at += this.box.left - box.left
            y.at += this.box.top - box.top
        }
        this.box = box
        this.rows = rows
        this.number = number
        hasPlace = true
    }

    fun isIn(rows: IntRange): Boolean = this.rows.first <= rows.last && this.rows.last >= rows.first

    /** It goes away, and stands still while it does. */
    fun goes() {
        isGone = true
        x.speed = 0.0
        y.speed = 0.0
    }

    /** It is wanted. One that was on its way out turns around at once. */
    fun stays() {
        if (isGone) waits = 0
        isGone = false
    }

    fun step() {
        if (isGone) {
            seen = max(0.0, seen - 1.0 / GOES_FOR)
            return
        }
        x.step(0.0, NAV_RUNS_ALONG)
        y.step(0.0, NAV_RUNS_ALONG)
        if (waits > 0) waits-- else seen = min(1.0, seen + 1.0 / COMES_FOR)
    }

    fun isStill(): Boolean =
        if (isGone) seen == 0.0 else seen == 1.0 && x.isStill(0.0, UNSEEN) && y.isStill(0.0, UNSEEN)

    fun rest() {
        x.rest(0.0)
        y.rest(0.0)
        waits = 0
        seen = 1.0
    }
}

/**
 * Moves the cards of a page with widgets. One clock takes all of them to their places, and lets them come and go, with the
 * same numbers as on the web.
 *
 * Only the cards near the window are made. Where they stand is known without them.
 *
 * @param size what the page is like, as long as nobody has measured it.
 * @param screen how high the window is, in pixels.
 */
@Stable
internal class WidgetGridMotion(
    private var size: GridSize,
    private var screen: Int,
) : SpringClock(moves = false) {
    var cells: List<GridCell>? = null
        private set

    /** The cards that have a place, in the order of the app and in the one that somebody sees. */
    private var here = emptyList<GridCard>()
    private var inOrder = emptyList<GridCard>()

    /** The ones that are on their way out. */
    private var gone = emptyList<GridCard>()

    /** The height goes along. Otherwise a page with fewer rows would scroll away at once. */
    private var high = 0
    private val higher = Moving(0.0)

    /** So many pixels of the page are above the window. */
    private var above = 0f

    /** Somebody has seen it already. */
    private var isSeen = false

    /** Goes up when the page has other cards, or has them in another order. */
    var changes by mutableIntStateOf(0)
        private set

    /** The rows that are near the window. */
    var near by mutableStateOf(IntRange.EMPTY)
        private set

    /** The card in which the keyboard is. It scrolls away, too, but does not take the focus with it. */
    var reached by mutableStateOf<String?>(null)
        private set
    var isOnPhone by mutableStateOf(size.isOnPhone)
        private set
    val isMoving: Boolean get() = moves

    init {
        look()
    }

    /**
     * These are on the page now, in this order. What is new comes, what is not in it any more goes, and all others go to
     * their places.
     */
    fun show(next: List<GridCell>) {
        if (next == cells) return
        val isFirst = cells == null
        cells = next
        val before = (here + gone).associateBy { it.id }
        here = next.map { (id) -> before[id]?.apply { stays() } ?: GridCard(id, isThere = isFirst) }
        // Nobody has seen what is far away from the window, or what has not begun to come.
        gone = (before.values - here.toSet()).filter { it.isMade && it.seen > 0 }.onEach(GridCard::goes)
        aim(glides = !isFirst)
        changes++
    }

    /**
     * The page has this size now. In a window that gets narrower, everybody needs his new place at once.
     *
     * @param isForPhone what the cards have been made for.
     * @return whether somebody may see them. In its first moment a page can have been made for a window of another kind, and
     *   the letters in it would change their size.
     */
    fun fit(
        next: GridSize,
        isForPhone: Boolean,
    ): Boolean {
        if (next != size) {
            val isOther = next.many != size.many
            size = next
            aim(glides = isSeen && isOther)
            look()
            if (isOther) changes++
            isOnPhone = next.isOnPhone
        }
        isSeen = isSeen || isForPhone == next.isOnPhone
        return isSeen
    }

    /** The page has scrolled. So many pixels of it are [above] a window that is as high as this [screen]. */
    fun see(
        above: Float,
        screen: Int,
    ) {
        this.above = above
        this.screen = screen
        look()
    }

    /** What is in the window, and half a window more at both ends, so that everything is there before somebody sees it. */
    private fun look() {
        near = rowAt(above - screen / 2)..rowAt(above + screen * 3 / 2)
    }

    private fun rowAt(y: Float): Int = floor(y / size.down).toInt()

    fun reaches(
        card: GridCard,
        hasFocus: Boolean,
    ) {
        if (hasFocus) {
            reached = card.id
        } else if (reached == card.id) {
            reached = null
        }
    }

    /**
     * The cards that have to be made: first the ones that go, and then all others in the order that one sees. As long as
     * something moves, whoever was there stays.
     */
    fun made(): List<GridCard> {
        for (card in inOrder) card.isMade = card.isIn(near) || (card.isMade && (isMoving || card.id == reached))
        return gone + inOrder.filter(GridCard::isMade)
    }

    /** Where everybody belongs now. */
    private fun aim(glides: Boolean) {
        val takes = cells.orEmpty().map(GridCell::takes)
        val places = placesIn(takes, size.many)
        val order = seenOrder(places)
        var rows = 0
        for ((number, i) in order.withIndex()) {
            val (place, span) = places[i] to spanOf(takes[i].shape, size.many)
            val its = place.down until place.down + span.down
            here[i].belongsTo(size.boxOf(place, span), its, number, glides)
            rows = max(rows, its.last + 1)
        }
        inOrder = order.map(here::get)
        val to = size.highOf(rows)
        if (glides) higher.at += high - to
        high = to
        if (!isStill()) moves = true
    }

    /** How high the page is right now, for whoever measures it. */
    fun highNow(): Int {
        if (higher.at != 0.0) frame
        return max(0, (high + higher.at).roundToInt())
    }

    override fun begin() {
        if (gone.none { it.seen == 0.0 }) return
        gone = gone.filter { it.seen > 0 }
        changes++
    }

    override fun step() {
        higher.step(0.0, NAV_RUNS_ALONG)
        here.forEach(GridCard::step)
        gone.forEach(GridCard::step)
    }

    override fun isStill(): Boolean = higher.isStill(0.0, UNSEEN) && (here + gone).all(GridCard::isStill)

    override fun rest() {
        higher.rest(0.0)
        here.forEach(GridCard::rest)
        if (gone.isNotEmpty()) changes++
        gone = emptyList()
    }
}

/** So many milliseconds a card needs to go. What comes waits nearly as long, so nobody has to read two at once. */
private const val GOES_FOR = 110
private const val WAITS_FOR = 90
private const val COMES_FOR = 180

/** So much smaller it is at its beginning and at its end. */
private const val SMALLER_BY = 0.06

/** Nobody sees a movement of less than that, in pixels. */
private const val UNSEEN = 0.25
