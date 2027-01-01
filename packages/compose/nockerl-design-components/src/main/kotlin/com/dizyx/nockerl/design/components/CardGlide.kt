package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

/** What kind of thing glides inside a card when it grows or shrinks. */
internal enum class GlideKind {
    /** A word or number. Glides by its start-center and scales smoothly if its letter size changes. */
    WORD,

    /** An icon, letters, or mark. Glides by its center and scales smoothly if its width changes. */
    SIGN,

    /** A graph, bar track, or picture box. Redrawn live at its interpolated width and height on every frame. */
    DRAWN,
}

/** Deterministic identity for a leaf so an outgoing ghost layer hides the exact leaves matched in the live layer. */
internal data class GlideId(
    val key: String,
    val row: String,
    val slot: String,
)

/** Where one leaf stands inside its card, in card-local pixels relative to start-top. */
internal data class GlidePart(
    val key: String,
    val row: String,
    val kind: GlideKind,
    val x: Float,
    val y: Float,
    val width: Float,
    val height: Float,
    val size: Float,
    val cut: Boolean = false,
    val inView: Boolean = true,
    val seen: Double = 1.0,
)

/** One part captured from an earlier look before switching. */
internal data class WasPart(
    val token: GlideId,
    val layerId: Int,
    val part: GlidePart,
)

/** One matched pair gliding from [from] to [to]. */
internal class ActiveGlide(
    val from: GlidePart,
    val to: GlidePart,
    var waits: Int,
    var seen: Double,
)

/** One live leaf whose coordinates are sampled relative to [CardGlide.root] when switching or pairing. */
internal class LiveLeaf(
    val token: GlideId,
    val kind: GlideKind,
    var coords: LayoutCoordinates,
    var direction: LayoutDirection,
    var size: Float,
    var cut: Boolean,
    var inScroll: Boolean,
)

/**
 * One frozen look of a card: either the live one, or an earlier look fading out behind it.
 *
 * @property id unique identity for this snapshot.
 * @property name the look name (`"small"`, `"large"`, or `"larger, with the small body"`).
 */
@Stable
internal class GlideLayer(
    val id: Int,
    val name: String,
    val isLarge: Boolean,
    val bodies: List<NockerlWidgetLargeBody>,
    val bodySize: IntSize,
    val bodyTop: Int,
    val hasHeadBelowTitle: Boolean,
    val scrollOffset: Int,
    var comes: Boolean,
    var waits: Int,
    var seen: Double,
) {
    val parts = LinkedHashMap<GlideId, GlidePart>()
    val liveNodes = LinkedHashMap<GlideId, LiveLeaf>()

    /** Parts matched to the live layer, hidden in this outgoing layer so nothing draws twice. */
    val hidden = HashSet<GlideId>()
}

/**
 * Moves everything inside a [NockerlWidget] when it changes size or receives its `largeBody`. What stands in both looks is
 * the same thing: words and signs glide, bars stretch, and graphs draw themselves anew in every moment. Only what is new
 * fades in after a third of the way, and what is gone fades out in 130 ms.
 */
@Stable
internal class CardGlide : SpringClock(moves = false) {
    private var nextId = 1

    /** Coordinates of the card's inner container, in which all [GlidePart] positions are measured. */
    var root: LayoutCoordinates? = null

    /** Last measured size and top offset of the live body slot, saved for outgoing ghost snapshots. */
    var liveBodySize: IntSize = IntSize.Zero
    var liveBodyTop: Int = 0

    /** Live [WidgetScroll] coordinates, state, and edge fade height in pixels, sampled lazily relative to [root]. */
    private var scrollCoords: LayoutCoordinates? = null
    private var scrollStateRef: ScrollState? = null
    private var scrollFadePx: Float = 0f

    /** The current live layer. */
    var liveLayer by mutableStateOf(
        GlideLayer(
            id = 0,
            name = "",
            isLarge = false,
            bodies = emptyList(),
            bodySize = IntSize.Zero,
            bodyTop = 0,
            hasHeadBelowTitle = false,
            scrollOffset = 0,
            comes = true,
            waits = 0,
            seen = 1.0,
        ),
    )
        private set

    /** Earlier looks fading out behind the live layer. */
    var outgoing by mutableStateOf<List<GlideLayer>>(emptyList())
        private set

    /** Whether a glide transition is currently running. */
    var isGliding by mutableStateOf(false)
        private set

    /** How much of the way is left, from 1 to 0, pulled by the same spring as the grid. */
    val left = Moving(0.0)
    private var far = 1.0
    private var pendingWas: List<WasPart> = emptyList()
    private var needsPair = false

    /** Active matched glides for the live layer, keyed by each leaf's [GlideId]. */
    val glides = HashMap<GlideId, ActiveGlide>()

    fun onItsWay(
        from: Float,
        to: Float,
    ): Float = (to + (from - to) * left.at).toFloat()

    /** Records the live scroll viewport so rows outside its non-faded area do not glide in from offscreen. */
    fun recordScroll(
        coords: LayoutCoordinates,
        state: ScrollState,
        fadePx: Float,
    ) {
        scrollCoords = coords
        scrollStateRef = state
        scrollFadePx = fadePx
    }

    /** Records a live leaf's coordinates into [liveLayer]; bounds are sampled lazily against [root]. */
    fun record(
        layer: GlideLayer,
        token: GlideId,
        kind: GlideKind,
        coords: LayoutCoordinates,
        direction: LayoutDirection,
        size: Float,
        cut: Boolean,
        inScroll: Boolean,
    ) {
        if (layer !== liveLayer) return
        layer.liveNodes[token] = LiveLeaf(token, kind, coords, direction, size, cut, inScroll)
    }

    /** Samples all attached [GlideLayer.liveNodes] relative to [root] into [GlideLayer.parts]. */
    private fun snapshotParts(layer: GlideLayer) {
        if (layer.liveNodes.isEmpty()) return
        val box = root?.takeIf { it.isAttached } ?: return
        val cardW = box.size.width.toFloat()
        val cardH = box.size.height.toFloat()
        val sCoords = scrollCoords?.takeIf { it.isAttached }
        val sState = scrollStateRef
        val viewport = sCoords?.let { box.localBoundingBoxOf(it, clipBounds = false) }
        val (topFade, bottomFade) =
            if (sCoords == null || sState == null || sState.maxValue !in 1..<Int.MAX_VALUE) {
                0f to 0f
            } else {
                val edge = max(1f, scrollFadePx)
                min(1f, sState.value / edge) * edge to
                    min(1f, (sState.maxValue - sState.value) / edge) * edge
            }
        layer.parts.clear()
        for ((token, leaf) in layer.liveNodes) {
            if (!leaf.coords.isAttached) continue
            val rect = box.localBoundingBoxOf(leaf.coords, clipBounds = false)
            if (rect.width <= 1f || rect.height <= 1f) continue
            val inCard = rect.top < cardH && rect.bottom > 0f
            val visibleInScroll =
                !leaf.inScroll ||
                    viewport == null ||
                    (
                        rect.top >= viewport.top + topFade - 1f &&
                            rect.bottom <= viewport.bottom - bottomFade + 1f
                    )
            val isRtl = leaf.direction == LayoutDirection.Rtl
            val x =
                when (leaf.kind) {
                    GlideKind.WORD -> if (isRtl) cardW - rect.right else rect.left
                    GlideKind.SIGN -> if (isRtl) cardW - rect.center.x else rect.center.x
                    GlideKind.DRAWN -> if (isRtl) cardW - rect.right else rect.left
                }
            val y = if (leaf.kind == GlideKind.DRAWN) rect.top else rect.center.y
            layer.parts[token] =
                GlidePart(
                    key = token.key,
                    row = token.row,
                    kind = leaf.kind,
                    x = x,
                    y = y,
                    width = rect.width,
                    height = rect.height,
                    size = leaf.size,
                    cut = leaf.cut,
                    inView = inCard && visibleInScroll,
                )
        }
    }

    /**
     * Switches to [nextName]. When the card has not been laid out yet, it simply takes the new look. Otherwise it captures
     * current visual positions (including mid-animation reversals) and starts the 420 ms glide.
     */
    fun switchTo(
        nextName: String,
        isLarge: Boolean,
        bodies: List<NockerlWidgetLargeBody>,
        hasHeadBelowTitle: Boolean,
        scrollOffset: Int,
        reducedMotion: Boolean,
    ) {
        val prev = liveLayer
        if (prev.name == nextName) {
            return
        }
        val prevSize = liveBodySize
        val prevTop = liveBodyTop
        if (prev.name.isEmpty() || prevSize == IntSize.Zero || reducedMotion) {
            rest()
            liveLayer =
                GlideLayer(
                    id = nextId++,
                    name = nextName,
                    isLarge = isLarge,
                    bodies = bodies,
                    bodySize = prevSize,
                    bodyTop = prevTop,
                    hasHeadBelowTitle = hasHeadBelowTitle,
                    scrollOffset = 0,
                    comes = true,
                    waits = 0,
                    seen = 1.0,
                )
            return
        }

        if (needsPair) ensurePaired()
        snapshotParts(prev)
        val was = ArrayList<WasPart>()
        if (!isGliding) {
            for ((token, part) in prev.parts) {
                if (part.inView) was += WasPart(token, prev.id, part.copy(seen = 1.0))
            }
        } else {
            for ((token, g) in glides) {
                val cur =
                    g.to.copy(
                        x = onItsWay(g.from.x, g.to.x),
                        y = onItsWay(g.from.y, g.to.y),
                        width = onItsWay(g.from.width, g.to.width),
                        height =
                            if (g.to.kind ==
                                GlideKind.DRAWN
                            ) {
                                onItsWay(g.from.height, g.to.height)
                            } else {
                                g.to.height
                            },
                        size = onItsWay(g.from.size, g.to.size),
                        seen = g.seen,
                    )
                was += WasPart(token, prev.id, cur)
            }
            for ((token, part) in prev.parts) {
                if (token !in glides && part.inView && prev.seen > 0.0) {
                    was += WasPart(token, prev.id, part.copy(seen = prev.seen))
                }
            }
        }

        val back = outgoing.find { it.name == nextName }
        val keptOutgoing =
            outgoing.filter { it !== back }.onEach {
                it.comes = false
                it.hidden.clear()
            }
        val frozenPrev =
            GlideLayer(
                id = prev.id,
                name = prev.name,
                isLarge = prev.isLarge,
                bodies = prev.bodies,
                bodySize = prevSize,
                bodyTop = prevTop,
                hasHeadBelowTitle = prev.hasHeadBelowTitle,
                scrollOffset = scrollOffset,
                comes = false,
                waits = 0,
                seen = prev.seen,
            )
        frozenPrev.parts.putAll(prev.parts)

        outgoing = keptOutgoing + frozenPrev
        liveLayer =
            GlideLayer(
                id = nextId++,
                name = nextName,
                isLarge = isLarge,
                bodies = bodies,
                bodySize = IntSize.Zero,
                bodyTop = 0,
                hasHeadBelowTitle = hasHeadBelowTitle,
                scrollOffset = 0,
                comes = true,
                waits = if (back != null) 0 else WAITS_MS,
                seen = back?.seen ?: 0.0,
            )
        pendingWas = was
        glides.clear()
        needsPair = true
        left.rest(1.0)
        far = 1.0
        isGliding = true
        moves = true
        draw()
    }

    /** Finds the source box of a [GlideKind.DRAWN] part on frame 0 before pairing completes. */
    fun drawnFrom(token: GlideId): GlidePart? {
        if (!isGliding) return null
        if (!needsPair) return glides[token]?.from
        return pendingWas
            .firstOrNull {
                it.part.kind == GlideKind.DRAWN && it.part.key == token.key && it.part.row == token.row
            }?.part ?: pendingWas.firstOrNull { it.part.kind == GlideKind.DRAWN && it.part.key == token.key }?.part
    }

    /** Target width in pixels for a drawn chart while shrinking, so labels that will not fit leave at once. */
    fun drawnTargetWidthPx(token: GlideId): Float? {
        if (!isGliding) return null
        val to = glides[token]?.to ?: liveLayer.parts[token] ?: return null
        return to.width
    }

    /** Pairs live parts against [pendingWas] once all `onPlaced` callbacks have run. */
    fun ensurePaired() {
        if (!needsPair) return
        needsPair = false
        snapshotParts(liveLayer)
        val nowList =
            liveLayer.parts.entries
                .filter { it.value.inView }
                .map { it.key to it.value }
        val pairs = pairGlideParts(nowList, pendingWas)
        val byLayer = outgoing.associateBy { it.id }
        var longest = 1.0
        for ((token, toPart) in nowList) {
            val fromWas = pairs[token] ?: continue
            byLayer[fromWas.layerId]?.hidden?.add(fromWas.token)
            val from = fromWas.part
            glides[token] = ActiveGlide(from = from, to = toPart, waits = 0, seen = from.seen)
            val move = hypot((from.x - toPart.x).toDouble(), (from.y - toPart.y).toDouble())
            val resize =
                if (toPart.kind == GlideKind.DRAWN) {
                    max(abs((from.width - toPart.width).toDouble()), abs((from.height - toPart.height).toDouble()))
                } else {
                    0.0
                }
            longest = max(longest, max(move, resize))
        }
        far = longest
    }

    /** Alpha for an unmatched element or hairline in [layer], reading [frame] while gliding. */
    fun layerAlpha(layer: GlideLayer): Float {
        if (!isGliding) return 1f
        frame
        return smoothRise(layer.seen)
    }

    override fun step() {
        left.step(0.0, NAV_RUNS_ALONG)
        if (liveLayer.waits > 0) {
            liveLayer.waits--
        } else {
            liveLayer.seen = min(1.0, liveLayer.seen + 1.0 / COMES_MS)
        }
        for (g in glides.values) {
            if (g.waits > 0) g.waits-- else g.seen = min(1.0, g.seen + 1.0 / COMES_MS)
        }
        for (old in outgoing) {
            old.seen = max(0.0, old.seen - 1.0 / GOES_MS)
        }
    }

    override fun isStill(): Boolean =
        left.isStill(0.0, UNSEEN / far) &&
            liveLayer.seen >= 1.0 &&
            glides.values.all { it.seen >= 1.0 } &&
            outgoing.all { it.seen <= 0.0 }

    override fun rest() {
        left.rest(0.0)
        liveLayer.waits = 0
        liveLayer.seen = 1.0
        glides.clear()
        pendingWas = emptyList()
        needsPair = false
        outgoing = emptyList()
        isGliding = false
    }

    companion object {
        /** What was there is gone after so many milliseconds. */
        const val GOES_MS = 130

        /** What is new waits until a third of the way is over, and then fades in. */
        const val WAITS_MS = 125
        const val COMES_MS = 240
    }
}

/**
 * Matches each element in [now] to the corresponding element in [before]: same row first, then across rows that do not
 * exist in both looks. Exact match to `pairsOf` on the web.
 */
internal fun pairGlideParts(
    now: List<Pair<GlideId, GlidePart>>,
    before: List<WasPart>,
): Map<GlideId, WasPart> {
    val pairs = LinkedHashMap<GlideId, WasPart>()
    val left = HashMap<String, MutableList<WasPart>>()
    for (one in before) left.getOrPut(one.part.key) { mutableListOf() }.add(one)
    val rowsNow = now.mapNotNull { (_, p) -> p.row.takeIf { it.isNotEmpty() } }.toSet()
    val rowsWas = before.mapNotNull { it.part.row.takeIf { r -> r.isNotEmpty() } }.toSet()

    fun find(
        token: GlideId,
        part: GlidePart,
        matches: (WasPart) -> Boolean,
    ) {
        if (token in pairs) return
        val candidates = left[part.key] ?: return
        val index = candidates.indexOfFirst(matches)
        if (index >= 0) pairs[token] = candidates.removeAt(index)
    }
    for ((token, part) in now) find(token, part) { it.part.row == part.row }
    for ((token, part) in now) if (part.row !in rowsWas) find(token, part) { it.part.row !in rowsNow }
    return pairs
}

internal fun smoothRise(value: Double): Float {
    val s = value.coerceIn(0.0, 1.0)
    return (s * s * (3.0 - 2.0 * s)).toFloat()
}
