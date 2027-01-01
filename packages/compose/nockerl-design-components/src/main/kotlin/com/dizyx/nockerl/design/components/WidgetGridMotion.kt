package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Moves the cards of a page with widgets. One clock takes all of them to their places, lets them come and go, and lifts and
 * sinks a held card, with the same numbers as on the web.
 *
 * Only the cards near the window are made. Where they stand is known without them.
 *
 * @param size what the page is like, as long as nobody has measured it.
 * @param screen how high the window is, in pixels.
 */
@Stable
internal class WidgetGridMotion(
    size: GridSize,
    private var screen: Int,
) : SpringClock(moves = false) {
    var size = size
        private set

    var cells: List<GridCell>? = null
        private set

    /** The cards that have a place, in the order of the app and in the one that somebody sees. */
    private var here = emptyList<GridCard>()
    private var inOrder = emptyList<GridCard>()

    /** The ones that are on their way out. */
    private var gone = emptyList<GridCard>()

    /** The height goes along. Otherwise a page with fewer rows would scroll away at once. */
    private var rowsNow = 0
    private var high = 0
    private val higher = Moving(0.0)

    /** So many pixels of the page are above the window. */
    private var above = 0f

    /** The page scrolls along with a card that grows, moves by keyboard, or sits at an edge. */
    val scroll = WidgetGridScroll()

    /** Somebody wants less motion: every change settles immediately without gliding. */
    var reducedMotion = false

    /** Somebody has tapped on this one, and wants it to be large, or small again. */
    private var tapped: Pair<String, Boolean>? = null

    /** Somebody holds this card (with pointer [heldCorner], or `null` when moving by keyboard). */
    var heldId: String? = null
        private set
    private var heldCorner: Offset? = null

    /** Separate snapshot flag for Back-button interception so lifting never recomposes the grid or its cards. */
    var isHeldState by mutableStateOf(false)
        private set

    /** The order that somebody wants, until the app takes it or everything comes to rest. */
    private var wantedOrder: List<String>? = null

    /** Smooth catch-up from the card's initial corner to the pointer when it lifts, so lifting never jumps. */
    private val comes = Moving(0.0)
    private var comesX = 0.0
    private var comesY = 0.0

    /** Cache for [placesOf], invalidated whenever [cells] or column count changes. */
    private var cachedPlaces: Triple<List<GridCell>, Pair<String, Int>, List<GridPlace>>? = null

    /** Pending TalkBack announcement after a TalkBack move action once the app adopts the new order. */
    private var pendingTalkBackMove: Pair<String, Int>? = null

    /** Live-region text for TalkBack announcements ("3 of 9", "Back to 3 of 9"). */
    var announcement by mutableStateOf<String?>(null)
        private set

    /** Card whose menu is currently open or that is being moved by keyboard, kept composed even if scrolled away. */
    var menuCardId: String? = null
    var keyMovedId by mutableStateOf<String?>(null)

    /** Somebody has seen it already. */
    private var isSeen = false

    /** Goes up when the page has other cards, or has them in another order. */
    var changes by mutableIntStateOf(0)
        private set

    /** Goes up when card target boxes or z-order change, invalidating placement only (never composition). */
    var placements by mutableIntStateOf(0)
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

    /** Called when [show] drops the currently held card so the pointer controller stops immediately. */
    var onHoldDropped: (() -> Unit)? = null

    init {
        look()
    }

    /** The shown widget cells (excluding the plus slot). */
    fun shownCells(): List<GridCell> = cells.orEmpty().filter { it.id != PLUS }

    /** Cards currently on the page in reading order (excluding plus). */
    fun seenCards(): List<GridCard> = inOrder.filter { it.id != PLUS }

    fun cardById(id: String): GridCard? = here.find { it.id == id }

    fun cornerOf(id: String): Offset = here.find { it.id == id }?.cornerNow() ?: Offset.Zero

    /** Announces [text] politely to TalkBack. Appends an invisible variation if identical to the previous text. */
    fun announce(text: String) {
        announcement = if (announcement == text) "$text\u200B" else text
    }

    /** Schedules a TalkBack announcement as soon as the app adopts a TalkBack move action for [id]. */
    fun expectTalkBackMove(
        id: String,
        fromIndex: Int,
    ) {
        pendingTalkBackMove = id to fromIndex
    }

    /** Cached placement options for [id] among the other shown widgets. */
    fun placesOf(id: String): List<GridPlace> {
        val current = cells.orEmpty()
        val cache = cachedPlaces
        if (cache != null && cache.first === current && cache.second == (id to size.many)) {
            return cache.third
        }
        val shown = shownCells()
        val others = shown.filter { it.id != id }.map(GridCell::takes)
        val its = shown.find { it.id == id }?.takes ?: GridTakes(NockerlWidgetShape.SQUARE)
        val places = placesAmong(others, its, size.many)
        cachedPlaces = Triple(current, id to size.many, places)
        return places
    }

    /** Visible card IDs with [id] moved to index [to]. */
    fun onPage(
        id: String,
        to: Int,
    ): List<String> {
        val ids = shownCells().map(GridCell::id)
        return orderAfter(ids, ids, id, to)
    }

    /** Reading-order 1-based position text ("3 of 9") when [id] stands at index [to] of shown widgets. */
    fun positionText(
        id: String,
        to: Int,
    ): String {
        val shown = shownCells()
        if (shown.isEmpty()) return ""
        val order = onPage(id, to)
        val byId = shown.associateBy(GridCell::id)
        val seen = seenOrder(placesIn(order.map { byId.getValue(it).takes }, size.many))
        return "${seen.indexOf(order.indexOf(id)) + 1} of ${shown.size}"
    }

    /** Finds the live card (excluding plus) at physical grid [point]. With [headOnly], skips a large card's scroll body. */
    fun cardAt(
        point: Offset,
        isMirrored: Boolean,
        headOnly: Boolean,
    ): GridCard? {
        val lx = if (isMirrored) size.wide - point.x else point.x
        return inOrder.lastOrNull { card ->
            if (card.id == PLUS || card.isGone) return@lastOrNull false
            val (corner, cur) = card.cornerNow() to card.sizeNow()
            val (x, y) = lx - corner.x to point.y - corner.y
            x in 0f..cur.width.toFloat() &&
                y in 0f..cur.height.toFloat() &&
                (!headOnly || card.headBottom == null || y < card.headBottom!!)
        }
    }

    /**
     * These are on the page now, in this order. What is new comes, what is not in it any more goes, and all others go to
     * their places.
     */
    fun show(next: List<GridCell>) {
        if (next == cells) return
        val isFirst = cells == null
        val prevIds = cells.orEmpty().filter { it.id != PLUS }.map(GridCell::id)
        val nextIds = next.filter { it.id != PLUS }.map(GridCell::id)
        cells = next
        cachedPlaces = null
        val before = (here + gone).associateBy { it.id }
        here = next.map { (id) -> before[id]?.apply { stays() } ?: GridCard(id, isThere = isFirst) }
        if (heldId != null && here.none { it.id == heldId }) {
            heldId = null
            isHeldState = false
            heldCorner = null
            wantedOrder = null
            scroll.stopEdge()
            onHoldDropped?.invoke()
        }
        // The app has an order of its own now. When it took the wanted one, nobody moves.
        if (heldId == null && prevIds != nextIds) {
            wantedOrder = null
        }
        // Nobody has seen what is far away from the window, or what has not begun to come.
        gone =
            if (reducedMotion) {
                emptyList()
            } else {
                (before.values - here.toSet()).filter { it.isMade && it.seen > 0 }.onEach(GridCard::goes)
            }
        aim(glides = !isFirst)
        changes++
        pendingTalkBackMove?.let { (id, fromIndex) ->
            val newIndex = nextIds.indexOf(id)
            if (newIndex >= 0 && newIndex != fromIndex) {
                pendingTalkBackMove = null
                announce(positionText(id, newIndex))
            } else if (newIndex < 0) {
                pendingTalkBackMove = null
            }
        }
        val its = tapped?.let { (id, isLarge) -> here.find { it.id == id && it.isLarge == isLarge } } ?: return
        tapped = null
        reveal(its.id)
    }

    /** Somebody has tapped on this one. As soon as the app gives it that size, the page goes along until one sees all of it. */
    fun taps(
        id: String,
        isLarge: Boolean,
    ) {
        tapped = id to isLarge
    }

    /** Scrolls the enclosing page smoothly until card [id] is completely in view (respecting [LiesOverPage]). */
    fun reveal(id: String) {
        val its = here.find { it.id == id } ?: return
        scroll.begins(its.box, size.density)
        if (reducedMotion) {
            scroll.rest()
            takesAlong()
        } else if (!scroll.isStill()) {
            moves = true
        }
    }

    fun hold(
        id: String,
        order: List<String>,
        corner: Offset?,
    ) {
        val card = here.find { it.id == id } ?: return
        if (corner != null && (heldId != id || heldCorner == null)) {
            val at = card.cornerNow()
            comes.rest(if (reducedMotion) 0.0 else 1.0)
            comesX = (at.x - corner.x).toDouble()
            comesY = (at.y - corner.y).toDouble()
            scroll.stopReveal()
        }
        heldId = id
        isHeldState = true
        heldCorner = corner
        wantedOrder = order
        card.markAbove()
        settleHold()
    }

    /** Releases the held card. With [order], cards stay in that order until the app adopts it or everything settles. */
    fun letGo(order: List<String>?) {
        heldId = null
        isHeldState = false
        heldCorner = null
        scroll.stopEdge()
        wantedOrder = order
        settleHold()
    }

    private fun settleHold() {
        aim(glides = !reducedMotion)
        if (reducedMotion) {
            rest()
        } else if (!isStill()) {
            moves = true
        }
        placements++
        draw()
    }

    /** Updates edge auto-scrolling for a pointer at [windowY]. Wakes the clock if scrolling starts. */
    fun edgeAt(windowY: Float) {
        if (scroll.edgeAt(windowY, size.density)) {
            moves = true
        }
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
            cachedPlaces = null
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
        scroll.gridTop = -above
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
        for (card in inOrder) {
            val keep =
                card.id == heldId ||
                    card.isAbove ||
                    card.id == reached ||
                    card.id == menuCardId ||
                    card.id == keyMovedId
            card.isMade = card.isIn(near) || keep || (card.isMade && isMoving)
        }
        return gone + inOrder.filter(GridCard::isMade)
    }

    /** Keeps the pointer-held card glued to the finger/cursor. */
    private fun follow() {
        val id = heldId ?: return
        val corner = heldCorner ?: return
        val card = here.find { it.id == id } ?: return
        card.x.rest(corner.x + comes.at * comesX - card.box.left)
        card.y.rest(corner.y + comes.at * comesY - card.box.top)
    }

    /** Where everybody belongs now. */
    private fun aim(glides: Boolean) {
        val movesNow = glides && !reducedMotion
        val currentCells = cells.orEmpty()
        val wanted = wantedOrder
        val pairs =
            if (wanted == null) {
                currentCells.zip(here)
            } else {
                val rank = wanted.withIndex().associate { (i, id) -> id to i }
                currentCells.zip(here).sortedBy { (cell, _) ->
                    if (cell.id == PLUS) Int.MAX_VALUE else rank[cell.id] ?: wanted.size
                }
            }
        val takes = pairs.map { it.first.takes }
        val places = placesIn(takes, size.many)
        val order = seenOrder(places)
        var rows = 0
        for ((number, i) in order.withIndex()) {
            val (cell, card) = pairs[i]
            val (place, span) = places[i] to spanOf(cell.takes.shape, size.many)
            val its = place.down until place.down + span.down
            val isPinned = card.id == heldId && heldCorner != null
            card.belongsTo(size.boxOf(place, span), its, number, cell, movesNow, isPinned)
            if (reducedMotion) card.rest(isHeld = card.id == heldId)
            rows = max(rows, its.last + 1)
        }
        inOrder = order.map { pairs[it].second }
        follow()
        // While somebody holds one, the page does not get lower (it would scroll away below his finger).
        rowsNow = if (heldId != null) max(rowsNow, rows) else rows
        val to = size.highOf(rowsNow)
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
        comes.step(0.0, NAV_RUNS_ALONG)
        scroll.step()
        for (card in here) {
            val isHeld = card.id == heldId
            card.step(isHeld = isHeld, isPinned = isHeld && heldCorner != null)
        }
        for (card in gone) card.step(isHeld = false, isPinned = false)
        follow()
    }

    override fun takesAlong() = scroll.goes(isLower = higher.at > 0, size.density)

    override fun isStill(): Boolean {
        val comesClose = UNSEEN / max(1.0, hypot(comesX, comesY))
        return higher.isStill(0.0, UNSEEN) &&
            comes.isStill(0.0, comesClose) &&
            scroll.isStill() &&
            here.all { it.isStill(isHeld = it.id == heldId, isPinned = it.id == heldId && heldCorner != null) } &&
            gone.all { it.isStill(isHeld = false, isPinned = false) }
    }

    override fun rest() {
        higher.rest(0.0)
        comes.rest(0.0)
        scroll.rest()
        for (card in here) card.rest(isHeld = card.id == heldId)
        follow()
        if (gone.isNotEmpty()) changes++
        gone = emptyList()
        placements++
        if (heldId == null && wantedOrder != null) {
            // The app did not take the order that somebody wanted, so all of them go back smoothly.
            wantedOrder = null
            aim(glides = !reducedMotion)
            if (!reducedMotion && !isStill()) {
                moves = true
            }
        }
    }
}

/** The place with the plus is the last one, and no app has a widget with that `id`. */
internal const val PLUS = "\u0000plus"
