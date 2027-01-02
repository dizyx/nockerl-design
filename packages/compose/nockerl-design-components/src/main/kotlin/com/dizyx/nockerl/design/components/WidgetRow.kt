package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.takeWhile
import kotlin.math.roundToInt

/**
 * One row of a [NockerlWidgetRows]. It is as high as its place, and all of that is the button.
 *
 * When [canExpand] is true in a large card, tapping the row unfolds its [details][NockerlWidgetRow.details] and optional
 * [action][NockerlWidgetRow.action] below the name while hiding `says` and `end`. When [reserveChevron] is true on a
 * non-expandable sibling row, the trailing chevron width is still reserved so all `end` numbers line up.
 */
@Composable
internal fun WidgetRow(
    row: NockerlWidgetRow,
    lines: Int,
    hasValues: Boolean,
    isWide: Boolean,
    isLarge: Boolean = false,
    hasHairline: Boolean = false,
    onOpen: ((String) -> Unit)?,
    modifier: Modifier,
    canExpand: Boolean = false,
    reserveChevron: Boolean = false,
    isOpen: Boolean = false,
    onToggle: (() -> Unit)? = null,
    runState: NockerlWidgetRowActionState? = null,
    runResult: String? = null,
    onRun: (() -> Unit)? = null,
    closedNotice: String? = null,
) {
    if (!canExpand) {
        WidgetRowHeader(
            row = row,
            lines = lines,
            hasValues = hasValues,
            isWide = isWide,
            isLarge = isLarge,
            hasHairline = hasHairline,
            onOpen = onOpen,
            modifier = modifier,
            canExpand = false,
            reserveChevron = reserveChevron,
            isOpen = false,
            hidesSummary = false,
            onToggle = null,
            closedNotice = null,
        )
        return
    }

    val openPartState = animateFloatAsState(if (isOpen) 1f else 0f, UNFOLDS, label = "widgetRowOpen")
    val isShown by remember { derivedStateOf { isOpen || openPartState.value > 0f } }
    val rowOpening = LocalWidgetRowOpening.current
    val scrollHost = LocalWidgetScroll.current
    val fadePx = with(LocalDensity.current) { WIDGET_FADES.toPx() }
    var rowCoords by remember { mutableStateOf<LayoutCoordinates?>(null) }

    // Share the animation State<Float> directly so graphs read it in layout on the same frame without recomposing.
    DisposableEffect(rowOpening, openPartState) {
        val stop = rowOpening?.register { openPartState.value }
        onDispose { stop?.invoke() }
    }

    // Follow the row into sight only while it unfolds (and once when mounted already open), never on later updates.
    var wasOpen by remember { mutableStateOf(isOpen) }
    LaunchedEffect(isOpen) {
        if (!isOpen) {
            wasOpen = false
            return@LaunchedEffect
        }
        if (wasOpen) {
            snapshotFlow { rowCoords }.filterNotNull().first()
            scrollOpenRowIntoView(scrollHost, rowCoords, fadePx)
        } else {
            wasOpen = true
            snapshotFlow { openPartState.value to rowCoords }
                .takeWhile { (part, _) -> part < 1f }
                .collect { (_, coords) -> scrollOpenRowIntoView(scrollHost, coords, fadePx) }
            withFrameNanos {}
            scrollOpenRowIntoView(scrollHost, rowCoords, fadePx)
        }
    }

    val saysLinePx =
        with(LocalDensity.current) {
            if (row.says != null && row.values == null) cardSmall().lineInDp().toPx() else 0f
        }
    val colors = LocalNockerlColors.current

    Layout(
        contents =
            listOf(
                {
                    if (hasHairline) {
                        Spacer(Modifier.glideFadeOnly().line(colors.cardHairline, atTop = true))
                    }
                },
                {
                    WidgetRowHeader(
                        row = row,
                        lines = lines,
                        hasValues = hasValues,
                        isWide = isWide,
                        isLarge = isLarge,
                        hasHairline = false,
                        onOpen = null,
                        modifier = Modifier,
                        canExpand = true,
                        reserveChevron = true,
                        isOpen = isOpen,
                        hidesSummary = isShown,
                        onToggle = onToggle,
                        closedNotice = closedNotice,
                    )
                },
                {
                    if (isShown) {
                        Box(
                            modifier =
                                Modifier
                                    .clipToBounds()
                                    .graphicsLayer {
                                        val p = openPartState.value
                                        alpha = if (p >= 1f) 1f else (p * 2.5f).coerceIn(0f, 1f)
                                    },
                        ) {
                            WidgetRowPanel(
                                details = row.details,
                                action = row.action,
                                runState = runState,
                                runResult = runResult,
                                onRun = onRun,
                                isInteractive = isOpen,
                            )
                        }
                    }
                },
            ),
        modifier = modifier.onPlaced { coords -> rowCoords = coords },
        measurePolicy =
            remember(isShown, openPartState, saysLinePx) {
                ExpandableRowLayout(isShown = isShown, part = { openPartState.value }, saysPx = saysLinePx)
            },
    )
}

@Composable
private fun WidgetRowHeader(
    row: NockerlWidgetRow,
    lines: Int,
    hasValues: Boolean,
    isWide: Boolean,
    isLarge: Boolean,
    hasHairline: Boolean,
    onOpen: ((String) -> Unit)?,
    modifier: Modifier,
    canExpand: Boolean,
    reserveChevron: Boolean,
    isOpen: Boolean,
    hidesSummary: Boolean,
    onToggle: (() -> Unit)?,
    closedNotice: String?,
) {
    val colors = LocalNockerlColors.current
    val isSigned = row.sign != null
    val isBelow = row.values != null && !isSigned
    val shownEnd = if (hidesSummary) null else row.end
    val shownSays = if (hidesSummary) null else row.says
    // With a sign and something at the end, both take the color. With only one of them, the sign of the state has the other
    // place. Above mountains it has none of its own, so there it stands in front of what is at the end.
    val isTinted = row.state != null && shownEnd != null && (isSigned || isBelow)
    val stateBefore = row.state.takeIf { !isSigned && !isBelow }
    val stateAtEnd = if (hidesSummary) null else row.state.takeIf { isBelow || (isSigned && row.end == null) }
    val small = if (isBelow) SMALL_STATE else STATE
    // Without anything that opens, or on a row that opens in place, there is no other page.
    val goesOut = !canExpand && row.external && onOpen != null
    val column = if (isSigned || stateBefore != null) COLUMN.grownWith(LETTERS) else null
    val least = if (column != null) LEAST.grownWith(LETTERS) else 0.dp
    val gap = if (isWide) Space.space3 else BETWEEN
    val around =
        if (hasValues) {
            VALUES_AROUND
        } else if (isLarge) {
            LARGE_ROW_AROUND
        } else {
            ROW_AROUND
        }
    val chevWidth = if (reserveChevron) CHEV_SIZE.grownWith(LETTERS) + CHEV_EXTRA_GAP else 0.dp
    val rowModifier =
        if (canExpand && onToggle != null) {
            val touches = remember { MutableInteractionSource() }
            val said =
                listOfNotNull(row.said(outside = false, hideSummary = isOpen), closedNotice)
                    .joinToString()
            modifier
                .lightsUp(touches, round = Radius.small)
                .clickable(touches, indication = null, role = Role.Button) { onToggle() }
                .clearAndSetSemantics {
                    contentDescription = said
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    if (closedNotice != null) liveRegion = LiveRegionMode.Polite
                }
        } else {
            modifier.opensWhole(row.id, onOpen, row.said(outside = goesOut))
        }
    val turn by arrowTurn(isOpen)

    Layout(
        contents =
            listOf(
                {
                    if (hasHairline) {
                        Spacer(Modifier.glideFadeOnly().line(colors.cardHairline, atTop = true))
                    }
                },
                {
                    val ink = row.state?.takeIf { isTinted }?.signInk(colors) ?: colors.onCardMuted
                    row.sign?.let { sign ->
                        Box(Modifier.glideSign(sign.glideKey(), row = row.name, slot = "${row.id}:sign")) {
                            WidgetSign(sign, ink)
                        }
                    }
                    stateBefore?.let { state ->
                        Box(Modifier.glideSign("state ${state.said}", row = row.name, slot = "${row.id}:stateBefore")) {
                            StateSign(state, STATE.grownWith(LETTERS))
                        }
                    }
                },
                {
                    val isRed = !isSigned && row.state == NockerlWidgetState.FAILED
                    if (row.values == null || isBelow) RowWords(row, shownSays, lines, isRed, goesOut)
                },
                {
                    if (stateAtEnd != null || shownEnd != null) {
                        val ink = row.state?.takeIf { isTinted }?.wordsInk(colors) ?: colors.onCardMuted
                        RowEnd(row.id, row.name, shownEnd, ink, isLarge) {
                            stateAtEnd?.let { state ->
                                Box(
                                    Modifier.glideSign(
                                        "state ${state.said}",
                                        row = row.name,
                                        slot = "${row.id}:stateEnd",
                                    ),
                                ) {
                                    StateSign(state, small.grownWith(LETTERS))
                                }
                            }
                        }
                    }
                },
                {
                    row.values?.let { values ->
                        Box(
                            Modifier.glideDrawn("smallMountains", row = row.name, slot = "${row.id}:values"),
                            propagateMinConstraints = true,
                        ) {
                            SmallMountains(values)
                        }
                    }
                },
                {
                    if (canExpand) {
                        Icon(
                            imageVector = ThinChevronSign,
                            contentDescription = null,
                            modifier = Modifier.size(CHEV_SIZE.grownWith(LETTERS)).rotate(turn),
                            tint = colors.onCardMuted,
                        )
                    }
                },
            ),
        modifier = rowModifier,
        measurePolicy =
            remember(column, least, gap, hasValues, around, chevWidth) {
                WidgetRowLayout(column, least, gap, hasValues, around, chevWidth)
            },
    )
}

/**
 * Stacks the row header and its unfolding panel. Reports the exact animated height in both measurement and intrinsics
 * so [CardRows] and [WidgetInLayout] animate smoothly frame by frame with zero jumps.
 */
private class ExpandableRowLayout(
    private val isShown: Boolean,
    private val part: () -> Float,
    private val saysPx: Float,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val hairline = parts[0].singleOrNull()
        val header = parts[1].single()
        val panel = parts[2].singleOrNull()
        val wide = if (width == Constraints.Infinity) maxOf(header.wanted, panel?.wanted ?: 0) else width
        if (!isShown || panel == null) {
            val natural = header.heightIn(wide)
            val all = natural.coerceIn(high)
            header.fill(IntSize(wide, all)).at(0, 0)
            hairline?.fill(IntSize(wide, all))?.at(0, 0)
            return IntSize(wide, all)
        }
        header.across(wide)
        panel.across(wide)
        val shownPanelH = (saysPx + (panel.height - saysPx) * part()).roundToInt().coerceAtLeast(0)
        val all = (header.height + shownPanelH).coerceIn(high)
        hairline?.fill(IntSize(wide, all))?.at(0, 0)
        header.at(0, 0)
        if (shownPanelH > 0) panel.at(0, header.height)
        return IntSize(wide, all)
    }
}

/**
 * All of it is one thing to say, and with [onOpen] one button. Its ground is a little wider than its words.
 */
@Composable
internal fun Modifier.opensWhole(
    id: String,
    onOpen: ((String) -> Unit)?,
    said: String,
): Modifier {
    val says = Modifier.clearAndSetSemantics { contentDescription = said }
    if (onOpen == null) return then(says)
    val touches = remember { MutableInteractionSource() }
    return lightsUp(touches, round = Radius.small)
        .clickable(touches, indication = null, role = Role.Button) { onOpen(id) }
        .then(says)
}

/** The name of a row, on as many lines as it may take, and cut off at the end of the room that is left. */
@Composable
private fun RowName(
    row: NockerlWidgetRow,
    lines: Int,
    isRed: Boolean,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val style = cardWords()
    Text(
        text = row.name,
        modifier =
            modifier.glideWord(
                "word ${row.name}",
                row = row.name,
                slot = "${row.id}:name",
                fontSize = style.fontSize,
                cut = true,
            ),
        color = if (isRed) colors.onCardError else colors.onCard,
        overflow = TextOverflow.Ellipsis,
        maxLines = lines,
        style = if (lines > 1) style.copy(lineHeight = 18.sp) else style,
    )
}

@Composable
private fun RowWords(
    row: NockerlWidgetRow,
    says: String?,
    lines: Int,
    isRed: Boolean,
    outside: Boolean,
) = Column {
    val colors = LocalNockerlColors.current
    if (outside) {
        // The name gives way first, and the sign behind it is never cut off.
        Row(verticalAlignment = Alignment.CenterVertically) {
            RowName(row, lines, isRed, Modifier.weight(1f, fill = false))
            Spacer(Modifier.width(BETWEEN_OUTSIDE))
            Icon(OutsideSign, contentDescription = null, Modifier.size(NAME_SIGN), tint = colors.onCardMuted)
        }
    } else {
        RowName(row, lines, isRed)
    }
    if (says != null && row.values == null) {
        val small = cardSmall()
        Text(
            text = says,
            modifier =
                Modifier.glideWord(
                    "word $says",
                    row = row.name,
                    slot = "${row.id}:says",
                    fontSize = small.fontSize,
                    cut = true,
                ),
            color = colors.onCardMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            style = small,
        )
    }
}

@Composable
private fun RowEnd(
    id: String,
    rowName: String,
    words: String?,
    ink: Color,
    isLarge: Boolean,
    sign: @Composable () -> Unit,
) = Row(horizontalArrangement = Arrangement.spacedBy(Space.space1), verticalAlignment = Alignment.CenterVertically) {
    sign()
    words?.let {
        val style = if (isLarge) cardWords() else cardSmall().copy(fontWeight = NockerlLabelWeight)
        Text(
            text = it,
            modifier =
                Modifier
                    .weight(1f, fill = false)
                    .glideWord("word $it", row = rowName, slot = "$id:end", fontSize = style.fontSize, cut = true),
            color = ink,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            style = style,
        )
    }
}

/** Stable glide key for a widget sign so the same sign glides across sizes. */
internal fun NockerlWidgetSign.glideKey(): String =
    when (this) {
        is NockerlWidgetSign.Letters -> "word $letters"
        is NockerlWidgetSign.Icon -> "sign ${icon.name}"
        is NockerlWidgetSign.Picture -> "sign picture"
        is NockerlWidgetSign.Word -> "sign $word"
    }

/** "Website, done, 5 hours" */
internal fun NockerlWidgetRow.said(
    outside: Boolean = false,
    hideSummary: Boolean = false,
): String {
    val shows = values?.takeIf { it.isNotEmpty() }?.inWords()
    val shownSays = if (hideSummary) null else says
    val shownEnd = if (hideSummary) null else end
    val behind =
        when {
            values == null -> listOf(shownSays, shownEnd)
            sign == null -> listOf(shownEnd, shows)
            else -> listOf(shows, shownEnd)
        }
    return (listOf(name, state?.said) + behind + listOfNotNull(OUTSIDE_WORDS.takeIf { outside }))
        .filterNot { it.isNullOrEmpty() }
        .joinToString()
}

/** What a screen reader says behind a row that leads to another website. */
internal const val OUTSIDE_WORDS = "leads to another website"

/** What mountains show, in words. All of the numbers would be too much to listen to. */
private fun List<Number>.inWords(): String {
    val (least, most) = minOf { it.toDouble() } to maxOf { it.toDouble() }
    if (least == most) return "always ${chartNumber(last())}"
    return "between ${chartNumber(least)} and ${chartNumber(most)}, ${chartNumber(last())} at the end"
}

/**
 * A sign, words, what stands at the end, and an optional trailing chevron slot. All of it is in the middle of the row,
 * unless there are mountains in it: those are as high as the row, and everything beside them stands at their foot.
 *
 * @param column so wide is the place for the sign, when there is one.
 * @param least so high is a row with a sign at least, without the room around it.
 * @param chevWidth width reserved at the end for the chevron and its extra spacing, or `0.dp` when no row opens.
 */
private class WidgetRowLayout(
    private val column: Dp?,
    private val least: Dp,
    private val gap: Dp,
    private val hasValues: Boolean,
    private val aroundDp: Dp,
    private val chevWidth: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val hairline = parts[0].singleOrNull()
        val sign = parts[1].singleOrNull()
        val words = parts[2].singleOrNull()
        val its = parts[3].singleOrNull()
        val values = parts[4].singleOrNull()
        val chevron = parts[5].singleOrNull()
        val between = gap.roundToPx()
        val around = aroundDp.roundToPx()
        val chevReserve = chevWidth.roundToPx()
        val chevTail = if (chevReserve > 0) chevReserve + between else 0
        chevron?.fit(chevReserve)
        its?.fit(if (width == Constraints.Infinity) width else width.without(chevTail) / 2)
        sign?.fit(column?.roundToPx() ?: 0)
        val start = column?.let { it.roundToPx() + between } ?: 0
        val end = its?.takeIf { words == null || hasRoom(words, width.without(start + it.width + between + chevTail)) }
        val behind = (end?.let { it.width + between } ?: 0) + chevTail
        words?.fit(width.without(start + behind))
        val wide = if (width == Constraints.Infinity) start + (words?.width ?: 0) + behind else width
        if (values != null && words != null) {
            val size = below(values, words, end, chevron, chevTail, wide, around, high)
            hairline?.fill(size)?.at(0, 0)
            return size
        }

        val each = listOfNotNull(sign, words, end, chevron).maxOfOrNull { it.height } ?: 0
        val needed = maxOf(each, least.roundToPx(), if (values == null) 0 else BESIDE.roundToPx())
        val all = (needed + 2 * around).coerceIn(high)

        fun Part.stand(x: Int) = at(x, if (hasValues) all - around - height else (all - height) / 2)
        hairline?.fill(IntSize(wide, all))?.at(0, 0)
        sign?.let { it.stand((column!!.roundToPx() - it.width).coerceAtLeast(0) / 2) }
        words?.stand(start)
        end?.stand(wide - chevTail - end.width)
        chevron?.stand(wide - chevron.width)
        values?.fill(IntSize(wide.without(start + behind), all.without(2 * around)))?.stand(start)
        return IntSize(wide, all)
    }

    /** With large letters, a name could lose everything but its dots. Then nothing stands at the end of the row. */
    private fun Density.hasRoom(
        words: Part,
        room: Int,
    ): Boolean = room >= NAME.roundToPx() || room >= words.wanted

    /** Mountains without a sign have a line for themselves, below the name. */
    private fun Density.below(
        values: Part,
        words: Part,
        end: Part?,
        chevron: Part?,
        chevTail: Int,
        wide: Int,
        around: Int,
        high: IntRange,
    ): IntSize {
        val line = maxOf(words.height, end?.height ?: 0, chevron?.height ?: 0)
        val all = (line + BELOW.roundToPx() + 2 * around).coerceIn(high)
        words.at(0, around)
        end?.let {
            val (name, says) = words.feet to it.feet
            it.at(
                wide - chevTail - it.width,
                around + if (name != null && says != null) name - says else (line - it.height) / 2,
            )
        }
        chevron?.at(wide - chevron.width, around + (line - chevron.height) / 2)
        values.fill(IntSize(wide, all.without(2 * around + line))).at(0, around + line)
        return IntSize(wide, all)
    }
}

/** Free above and below mountains in a row. */
internal val VALUES_AROUND = 6.dp

/** So high are mountains at least, behind a sign and below a name. */
private val BESIDE = 24.dp
private val BELOW = 20.dp

/** So much of a name stands there at least: two or three letters, and its dots. */
private val NAME = 24.sp

private val COLUMN = Space.space6
private val LEAST = 22.dp
private val BETWEEN = 10.dp
private val STATE = 18.dp
private val SMALL_STATE = 14.dp
private val LETTERS = 14.sp
private val CHEV_SIZE = 20.dp
private val CHEV_EXTRA_GAP = Space.space3

/** Room between a name and the sign that it leads out, and how large that sign is: as large as the small letters of a row. */
private val BETWEEN_OUTSIDE = Space.space2 - Space.spacePx
private val NAME_SIGN = SMALL_STATE
