package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.roundToInt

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

    /** The page scrolls along with a card that grows. */
    val scroll = WidgetGridScroll()

    /** Somebody wants less motion: every change settles immediately without gliding. */
    var reducedMotion = false

    /** Somebody has tapped on this one, and wants it to be large, or small again. */
    private var tapped: Pair<String, Boolean>? = null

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
        gone =
            if (reducedMotion) {
                emptyList()
            } else {
                (before.values - here.toSet()).filter { it.isMade && it.seen > 0 }.onEach(GridCard::goes)
            }
        aim(glides = !isFirst)
        changes++
        val its = tapped?.let { (id, isLarge) -> here.find { it.id == id && it.isLarge == isLarge } } ?: return
        tapped = null
        scroll.begins(its.box, size.density)
        if (reducedMotion) {
            scroll.rest()
            takesAlong()
        } else if (!scroll.isStill()) {
            moves = true
        }
    }

    /** Somebody has tapped on this one. As soon as the app gives it that size, the page goes along until one sees all of it. */
    fun taps(
        id: String,
        isLarge: Boolean,
    ) {
        tapped = id to isLarge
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
        // Only now the page is as high as it will be, and can go the last bit.
        if (!isMoving) takesAlong()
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
        val movesNow = glides && !reducedMotion
        val takes = cells.orEmpty().map(GridCell::takes)
        val places = placesIn(takes, size.many)
        val order = seenOrder(places)
        var rows = 0
        for ((number, i) in order.withIndex()) {
            val (place, span) = places[i] to spanOf(takes[i].shape, size.many)
            val its = place.down until place.down + span.down
            here[i].belongsTo(size.boxOf(place, span), its, number, cells!![i], movesNow)
            if (reducedMotion) here[i].rest()
            rows = max(rows, its.last + 1)
        }
        inOrder = order.map(here::get)
        val to = size.highOf(rows)
        if (movesNow) higher.at += high - to else higher.rest(0.0)
        high = to
        if (!reducedMotion && !isStill()) moves = true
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
        scroll.step()
        here.forEach(GridCard::step)
        gone.forEach(GridCard::step)
    }

    override fun takesAlong() = scroll.goes(isLower = higher.at > 0, size.density)

    override fun isStill(): Boolean =
        higher.isStill(0.0, UNSEEN) && scroll.isStill() && (here + gone).all(GridCard::isStill)

    override fun rest() {
        higher.rest(0.0)
        scroll.rest()
        here.forEach(GridCard::rest)
        if (gone.isNotEmpty()) changes++
        gone = emptyList()
    }
}
