package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.layout.LayoutCoordinates
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** What the app and somebody's hand want right now. */
internal data class FilterWanted(
    val isOpen: Boolean = false,
    /** The kind that has the cyan outline. */
    val kind: FilterPick? = null,
    /** The project or the group that has one. */
    val whose: FilterPick? = null,
)

/** How the filter looks in one moment. The rest of it is asked for each thing in the card. */
internal class FilterLook(
    val corners: List<FilterPoint>,
    val radius: Double,
    /** How much one sees of the light on its triangles, from 0 to 1. */
    val light: Double,
    /** How far it has fallen off the page. */
    val fallen: Double,
    /** Under a finger it is a little smaller. */
    val size: Double,
    /** So far below its place the upper row is, because the edge of the card is still on its way. */
    val behind: Double,
    /** Where the upper row ends, and nothing else is above that. */
    val limit: Double,
) {
    /** The line around it, above the middle of its lower edge. Its ground, its edge and its card need the same one. */
    fun path(density: Float): Path = path ?: corners.outline(radius).toPath(density).also { path = it }

    private var path: Path? = null
}

/**
 * Moves the filter at the lower edge of a page: its outline, everything in its card, the cyan outlines of what is chosen,
 * and the whole pill when it falls off the page. One clock moves all of it, and whoever draws asks what he needs. The web
 * moves with the same numbers. All of them are in dp.
 */
@Stable
internal class FilterMotion : SpringClock(moves = true) {
    private val bottom = Goes()
    private val top = Goes()
    private val corner = Goes()
    private val shoulder = Goes()
    private val high = Goes()
    private val tipX = Goes()
    private val tip = Goes()
    private val radius = Goes()

    /** How much of what is in the card is there. */
    private val inner = Goes(pixels = 400.0)
    private val pulled = Goes()
    private val fallen = Goes()
    private val pressed = Goes(pixels = 10.0)

    /** The two outlines around what is chosen. */
    val kind = FilterOutline()
    val whose = FilterOutline()
    private val all =
        listOf(bottom, top, corner, shoulder, high, tipX, tip, radius, inner, pulled, fallen, pressed) +
            listOf(kind, whose).flatMap { listOf(it.way, it.there) }

    /** What is wanted, and what it goes to already. */
    private var wanted = FilterWanted()
    private var aimed: FilterWanted? = null
    private var isNew = true
    private var tapped = 0.0

    /** How large the pill and the card are, how high the pill is, and how far it falls. Nobody knows them at first. */
    private var pill = 0.0
    private var card: FilterBox? = null
    private var pillHigh = PILL_HIGH
    private var falls = FALLEN

    /** What is in the card, how large a dp is there, and how far it has scrolled. */
    var inCard: LayoutCoordinates? = null
    var density = 1f
    var scroll: ScrollState? = null

    private val rows = mutableSetOf<FilterRow>()
    private val items = mutableMapOf<FilterPick, FilterItem>()

    /** Everything has a new place, and nobody has measured it yet. */
    private var isMeasured = false
    private var look: FilterLook? = null
    private var lookedAt = -1L

    /** Something of the card can be seen. */
    val showsCard: Boolean by derivedStateOf {
        frame
        inner.at >= SEEN || inner.to > 0
    }

    /** Goes to what is wanted now. The first time, all of it is simply there. */
    fun show(next: FilterWanted) {
        if (next == wanted) return
        wanted = next
        goOn()
    }

    /** The pill has its size, and falls so far that nobody sees it any more. */
    fun fits(
        wide: Double,
        high: Double,
        below: Double,
    ) {
        falls = FALLEN + below
        if (wide == pill && high == pillHigh) return
        pill = wide
        pillHigh = high
        goOn()
    }

    /** The card has its size. */
    fun fitsCard(
        wide: Double,
        high: Double,
    ) {
        if (card?.wide == wide && card?.high == high) return
        card = FilterBox(0.0, 0.0, wide, high)
        isMeasured = false
        goOn()
    }

    /** It is gone, and the next one has to be measured first. */
    fun losesCard() {
        card = null
        inCard = null
    }

    fun enters(row: FilterRow) {
        rows += row
        moved()
    }

    fun leaves(row: FilterRow) {
        rows -= row
        moved()
    }

    fun enters(item: FilterItem) {
        items[item.pick] = item
        isMeasured = false
        goOn()
    }

    fun leaves(item: FilterItem) {
        if (items[item.pick] !== item) return
        items -= item.pick
        goOn()
    }

    /** Something in the card can have an outline now, or not any more. */
    fun changes() = goOn()

    /** Something in the card has another place. */
    fun moved() {
        isMeasured = false
        draw()
    }

    /** What is there in the card, as [inside] sees it. */
    fun pickAt(
        at: Offset,
        inside: LayoutCoordinates,
    ): FilterItem? = items.values.firstOrNull { at in (it.boundsIn(inside) ?: return@firstOrNull false) }

    fun itemOf(pick: FilterPick?): FilterItem? = items[pick]

    /** Somebody taps there, so far beside the middle of the pill. The mountain begins there. */
    fun tapAt(x: Double) {
        tapped = x.coerceIn(-BESIDE, BESIDE)
    }

    /** A finger is on the pill. Then the card should be there already, although nobody sees it. */
    var isPressed by mutableStateOf(false)
        private set

    /** It is as large as its card, and nothing of that is beside the mountain. */
    val isFull: Boolean get() = inner.at == 1.0 && pulled.at == 0.0 && isStill()

    /** It is closed, and nothing of its card moves any more. */
    var isClosed by mutableStateOf(true)
        private set

    /** A finger is on the pill, or has gone. */
    fun press(isPressed: Boolean) {
        this.isPressed = isPressed
        pressed.go(if (isPressed) 1.0 else 0.0, if (isPressed) Pull(1600.0, 1.0) else Pull(700.0, 0.6))
        moves = true
    }

    /** Somebody pulls the open card, and is so far below where he began. Up it hardly gives way. */
    fun pullTo(by: Double) {
        pulled.jump(if (by > 0) by else by * 0.12)
        draw()
    }

    fun letGo() {
        pulled.go(0.0, Pull(420.0, 0.6))
        moves = true
    }

    /** It falls off the page, or comes back. */
    fun fall(isAway: Boolean) {
        fallen.go(if (isAway) falls else 0.0, if (isAway) Pull(210.0, 1.0) else Pull(300.0, 0.72))
        moves = true
    }

    private fun goOn() {
        isNew = true
        moves = true
        draw()
    }

    override fun begin() {
        // Nobody knows how large the card will be before it has been measured.
        if (!isNew || pill == 0.0 || (wanted.isOpen && card == null)) return
        isNew = false
        val before = aimed
        aimed = wanted
        if (wanted.isOpen) isClosed = false
        aim(before)
        kind.aim(wanted.kind, before)
        whose.aim(wanted.whose, before)
    }

    /** One size becomes another one, while it stays open or stays closed. */
    private fun fit(
        half: Double,
        goal: Double,
        beside: Double,
        by: (Goes, Double) -> Unit,
    ) {
        for (one in listOf(bottom, top)) by(one, half)
        for (one in listOf(corner, high, tip)) by(one, goal)
        by(shoulder, beside)
        by(radius, if (wanted.isOpen) ROUND else pillHigh / 2)
    }

    private fun aim(before: FilterWanted?) {
        val isOpen = wanted.isOpen
        val half = (if (isOpen) card!!.wide else pill) / 2
        val goal = if (isOpen) card!!.high else pillHigh
        val beside = if (isOpen) half * 0.52 else min(min(half * 0.72, FOOT), half - pillHigh / 2)
        when {
            before == null -> {
                fit(half, goal, beside, Goes::jump)
                inner.jump(if (isOpen) 1.0 else 0.0)
            }
            before.isOpen == isOpen -> {
                // Its edge is flat, and nobody sees where its shoulders are.
                if (!isOpen && high.at <= pillHigh + 1) shoulder.jump(beside)
                fit(half, goal, beside) { one, to -> one.go(to, if (isOpen) FITS_OPEN else FITS_CLOSED) }
            }
            isOpen -> opens(half, goal, beside)
            else -> closes(half, goal, beside)
        }
    }

    /** The tip first, then the shoulders, then the corners. */
    private fun opens(
        half: Double,
        goal: Double,
        beside: Double,
    ) {
        tipX.jump(tapped)
        tapped = 0.0
        tipX.go(0.0, Pull(170.0, 0.9))
        fallen.go(0.0, Pull(420.0, 0.92))
        tip.go(goal, Pull(330.0, 0.8))
        shoulder.go(beside, Pull(330.0, 0.86), wait = 30)
        bottom.go(half, Pull(330.0, 0.88), wait = 40)
        high.go(goal, Pull(330.0, 0.84), wait = 60)
        top.go(half, Pull(330.0, 0.86), wait = 80)
        corner.go(goal, Pull(330.0, 0.86), wait = 110)
        radius.go(ROUND, Pull(500.0, 0.92), wait = 60)
        inner.go(1.0, Pull(130.0, 1.0), wait = 90)
    }

    /** The card sinks with a flat edge, and one mountain in the middle of it goes last. */
    private fun closes(
        half: Double,
        goal: Double,
        beside: Double,
    ) {
        inner.go(0.0, Pull(1500.0, 1.0))
        pulled.go(0.0, Pull(500.0, 0.92))
        if (abs(high.at - corner.at) < 1) shoulder.jump(FOOT)
        shoulder.go(beside, Pull(460.0, 0.9))
        corner.go(goal, Pull(460.0, 0.95))
        high.go(goal, Pull(460.0, 0.95))
        tip.go(goal, Pull(460.0, 0.95), wait = 26)
        top.go(half, Pull(460.0, 0.92), wait = 30)
        bottom.go(half, Pull(460.0, 0.86), wait = 60)
        radius.go(pillHigh / 2, Pull(500.0, 0.92), wait = 120)
    }

    /** What is chosen now, and where its outline comes from. */
    private fun FilterOutline.aim(
        pick: FilterPick?,
        before: FilterWanted?,
    ) {
        if (pick == null || items[pick]?.canHave() != true) {
            there.go(0.0, APPEARS)
            this.pick = null
            return
        }
        if (this.pick == pick) return
        val glides = this.pick != null && before != null && wanted.isOpen
        val isOnItsWay = way.at < 0.98 || this.pick !in items
        from = this.pick.takeIf { glides && !isOnItsWay }
        fromAt = at.takeIf { glides && isOnItsWay }
        this.pick = pick
        to = pick
        way.jump(if (glides) 0.0 else 1.0)
        way.go(1.0, GLIDES)
        there.go(1.0, APPEARS)
    }

    override fun step() = all.forEach { it.step() }

    override fun isStill(): Boolean = all.all { it.isThere }

    override fun rest() {
        all.forEach { it.rest() }
        if (!wanted.isOpen) isClosed = true
    }

    /** All of it in this moment. Whoever draws asks for it, and is called again with the next picture. */
    fun look(): FilterLook {
        val now = frame
        look?.let { if (lookedAt == now) return it }
        if (aimed == null) begin()
        measure()
        val (by, least) = pulled.at to pillHigh * 0.6
        val corners =
            FilterForm(
                bottom = bottom.at,
                top = top.at,
                corner = max(least, corner.at - by * 0.5),
                shoulder = shoulder.at,
                high = max(least, high.at - by * 0.72),
                tipX = tipX.at,
                tip = max(least, tip.at - by),
                radius = radius.at,
            ).corners()
        val speed = max(max(abs(tip.speed), abs(corner.speed)), max(abs(bottom.speed) * 1.2, abs(pulled.speed) * 0.5))
        val upper = rows.firstOrNull { it.isAlong }
        val high = card?.high ?: 0.0
        val behind = (high - corner.at) * part((inner.at - 0.9) * 12)
        val next =
            FilterLook(
                corners = corners,
                radius = max(0.0, radius.at),
                light = part(speed / FULL_LIGHT),
                fallen = fallen.at,
                size = 1 - PRESSED * pressed.at,
                behind = behind,
                limit = if (upper == null) Double.POSITIVE_INFINITY else high - upper.bottom - behind,
            )
        look = next
        lookedAt = now
        return next
    }

    /** Where everything in the card stands at rest. */
    private fun measure() {
        val card = card ?: return
        val inCard = inCard?.takeIf { it.isAttached } ?: return
        if (isMeasured) return
        isMeasured = true
        for (row in rows) {
            val (outside, inside) = (row.outside ?: continue) to (row.inside ?: continue)
            if (!outside.isAttached || !inside.isAttached) continue
            val from = inCard.localPositionOf(outside, Offset.Zero)
            row.bottom = (from.y + outside.size.height) / density.toDouble()
            val its = items.values.filter { it.row === row }
            for (item in its) {
                item.box =
                    (item.place ?: item.touch)?.takeIf { it.isAttached }?.let { boxOf(it, inside, from, card) }
                        ?: item.box
            }
            its.sortedBy { it.box.x }.forEachIndexed { i, one -> one.shift = (i - (its.size - 1) / 2.0) * row.apart }
        }
    }

    private fun boxOf(
        place: LayoutCoordinates,
        inside: LayoutCoordinates,
        from: Offset,
        card: FilterBox,
    ): FilterBox {
        val at = inside.localPositionOf(place, Offset.Zero) + from
        val (wide, high) = place.size.width / density.toDouble() to place.size.height / density.toDouble()
        return FilterBox(at.x / density + (wide - card.wide) / 2, card.high - at.y / density - high, wide, high)
    }

    /** How much of a row is there. */
    private val FilterRow.part: Double get() = part(inner.at * 1.75 - turn * 0.22)

    /** Where it is at this moment. */
    private fun FilterItem.now(behind: Double): FilterBox {
        val left = 1 - row.part
        return box.copy(x = box.x - left * shift, y = box.y - left * COMES_FROM - if (row.isAlong) behind else 0.0)
    }

    /** So far below its place a row is. */
    fun down(row: FilterRow): Double = look().let { (1 - row.part) * COMES_FROM + if (row.isAlong) it.behind else 0.0 }

    /** So far to the side something in a row is, because its things stand closer together at first. */
    fun aside(item: FilterItem): Double = look().let { (item.row.part - 1) * item.shift }

    /** How much one sees of a row, and of the words below its signs. Those come when the signs are far enough apart. */
    fun seen(row: FilterRow): Double = look().let { row.part }

    fun wordsSeen(row: FilterRow): Double = look().let { part(row.part * 3.2 - 2.2) }

    /** How much one sees of something in the card. Nothing is ever beside the mountain, or on the signs of the upper row. */
    fun seen(item: FilterItem): Double {
        val look = look()
        val (up, most) = scroll?.run { value / density to maxValue } ?: (0f to 0)
        // What is above and below what scrolls is cut off there, so in the end one sees all of the rest.
        if (most in 1..<Int.MAX_VALUE && inner.at > 0.9) return 1.0
        val now = item.now(look.behind)
        val free = look.corners.sees(now.copy(y = now.y + up))
        return if (item.row.isAlong) free else free * part((look.limit - now.y - now.high) / ABOVE_SIGN + 1)
    }

    /** How high the card is, from where everything in it is measured. */
    val cardHigh: Double get() = card?.high ?: 0.0

    /** Where this outline is, and how much one sees of it. */
    fun boxOf(outline: FilterOutline): Pair<FilterBox, Double>? {
        val look = look()
        val item = items[outline.to] ?: return outline.at?.let { it to part(outline.there.at) }
        val to = item.now(look.behind)
        val from = outline.from?.let { items[it]?.now(look.behind) } ?: outline.fromAt ?: to

        fun on(what: (FilterBox) -> Double) = what(from) + (what(to) - what(from)) * outline.way.at
        val box = FilterBox(on { it.x }, on { it.y }, max(0.0, on { it.wide }), max(0.0, on { it.high }))
        outline.at = box
        // It comes together with the words, and what it is around has to be there.
        return box to part(outline.there.at) * wordsSeen(item.row) * seen(item)
    }

    private companion object {
        /** How round the card is. The pill is round all the way. */
        const val ROUND = 16.0

        /** So far beside the middle of the pill the mountain can begin. */
        const val BESIDE = 60.0

        /**
         * So far beside the middle a mountain begins that goes last while the card sinks. It keeps out of the round ends
         * of the pill.
         */
        const val FOOT = 72.0

        /** What is in the card comes from so far below. */
        const val COMES_FROM = 22.0

        /** So much smaller it is under a finger. */
        const val PRESSED = 0.035

        /** So much a tile has above its sign. The words of the upper row go over that, but never over the sign. */
        const val ABOVE_SIGN = 11.0

        /** At this speed one sees all of the light on its triangles, in dp for each second. */
        const val FULL_LIGHT = 1500.0

        /** Before that, nobody sees anything of what is in the card. */
        const val SEEN = 0.01

        val FITS_OPEN = Pull(420.0, 0.86)
        val FITS_CLOSED = Pull(460.0, 0.86)
        val GLIDES = Pull(560.0, 0.84)
        val APPEARS = Pull(900.0, 0.92)
    }
}

private fun part(value: Double): Double = value.coerceIn(0.0, 1.0)

/** So far the pill falls off the page, together with its shadow. */
internal const val FALLEN = 110.0
