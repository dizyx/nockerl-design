package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.launch

/**
 * What stands in a row for several messages: a line that shows when they came, and below it each of them, the newest first.
 * One at a time opens in its place. It begins where the row has its sign, so that a dot is in the line that it belongs to.
 *
 * @param id the one of the row.
 * @param about its name.
 */
@Composable
internal fun InboxEach(
    id: String,
    about: String,
    each: List<NockerlInboxOne>,
    calls: InboxCalls,
    modifier: Modifier = Modifier,
) {
    var before by remember { mutableStateOf<InboxKnown?>(null) }
    val known = remember(each) { InboxKnown.of(each, before) }.also { if (before !== it) before = it }
    var open by rememberSaveable { mutableStateOf<String?>(null) }
    var isAll by rememberSaveable { mutableStateOf(false) }
    val hasRest = isAll && known.hasMore
    val place = rememberKeepsItsPlace()
    val unfolding = rememberUnfolding(hasRest, place)
    val onToggle = { one: String, line: HeldLine ->
        val opens = one != open
        calls.onToggleEach(id, one, line, opens)
        open = one.takeIf { opens }
    }
    Column(modifier = modifier.then(place.modifier).padding(bottom = Space.space2)) {
        val day = remember(known) { dayOf(known.ones, known.fresh, System.currentTimeMillis()) }
        // While the line folds up, it is still the one that it was.
        var line by remember { mutableStateOf(day.orEmpty()) }
        if (day != null) line = day
        Unfolds(isOpen = day != null) { Day(line, since = known.ones.last().ago) }
        Spacer(Modifier.height(Space.space3))
        Ones(known.ones.take(known.many), known.fresh, open, onToggle)
        if (hasRest || unfolding.isSeen) {
            Column(Modifier.unfoldsAboveItsButton(unfolding)) {
                Ones(known.ones.drop(known.many), known.fresh, open, onToggle)
            }
        }
        if (known.hasMore) {
            val words = if (isAll) "Show less" else "Show all ${known.ones.size}"
            Box(modifier = Modifier.padding(start = BESIDE_DOT, top = Space.space1, bottom = Space.space2)) {
                MoreButton(words, said = "$words: $about", isAll, isLarge = true) { isAll = !isAll }
            }
        }
    }
}

private fun Modifier.unfoldsAboveItsButton(unfolding: Unfolding): Modifier =
    layout { measurable, space ->
        val all = measurable.measure(space.copy(minHeight = 0, maxHeight = Constraints.Infinity))
        unfolding.rest = all.height
        layout(all.width, all.height - unfolding.hidden()) { all.place(0, 0) }
    }.then(unfolding.clip())

@Composable
private fun Ones(
    ones: List<NockerlInboxOne>,
    fresh: Set<String>,
    open: String?,
    onToggle: (String, HeldLine) -> Unit,
) {
    val rows = rememberComesAndGoes(ones) { it.id }
    for (row in rows.seen) {
        key(row.id) {
            rows.Moves(row)
            One(row.item, isNew = row.id in fresh, isOpen = row.id == open, onToggle, Modifier.comesDown(row))
        }
    }
}

@Composable
private fun One(
    one: NockerlInboxOne,
    isNew: Boolean,
    isOpen: Boolean,
    onToggle: (String, HeldLine) -> Unit,
    modifier: Modifier = Modifier,
) = Column(modifier = modifier) {
    val colors = LocalNockerlColors.current
    // While its button folds up, it is still the one that it was.
    var does by remember { mutableStateOf(one.action) }
    if (one.action != null) does = one.action
    val canOpen = one.hasWords || one.action != null
    val line = remember { HeldLine() }
    val opens = Modifier.clickable(role = Role.Button) { onToggle(one.id, line) }
    Row(
        modifier =
            line.modifier
                .then(if (canOpen) opens else Modifier)
                .clearAndSetSemantics {
                    contentDescription = listOfNotNull("New".takeIf { isNew }, one.name, one.ago).joinToString()
                    if (canOpen) stateDescription = if (isOpen) "Expanded" else "Collapsed"
                }.fillMaxWidth()
                .heightIn(min = 44.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.width(BESIDE_DOT)) {
            if (isNew) {
                Spacer(
                    Modifier.offset(x = Space.space2).size(Space.space2).background(colors.accentPrimary, CircleShape),
                )
            }
        }
        Text(
            text = one.name,
            modifier = Modifier.weight(1f),
            style = inboxName(),
            color = if (isNew) colors.onCard else colors.onCardMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
        )
        Text(
            one.ago,
            Modifier.padding(horizontal = Space.space3),
            style = inboxSmall(),
            color = colors.onCardMuted,
            maxLines = 1,
        )
        val arrow = Modifier.size(16.dp.grownWith(14.sp))
        // Without an arrow, the time still stands below the other ones.
        if (canOpen) ArrowOfOne(isOpen, arrow) else Spacer(arrow)
    }
    Unfolds(isOpen = isOpen && canOpen) {
        Column(modifier = Modifier.padding(start = BESIDE_DOT, bottom = Space.space4)) {
            if (one.hasWords) InboxWords(one.name, one.words)
            Unfolds(isOpen = one.action != null) {
                val action = does ?: return@Unfolds
                AsHighAsItLooks {
                    NockerlButton(
                        text = action.label,
                        onClick = action.onClick,
                        modifier = Modifier.padding(top = Space.space3),
                        variant = NockerlButtonVariant.SECONDARY,
                        size = NockerlButtonSize.SM,
                    )
                }
            }
        }
    }
}

@Composable
private fun ArrowOfOne(
    isOpen: Boolean,
    modifier: Modifier,
) {
    val turn by animateFloatAsState(
        targetValue = if (isOpen) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs),
        label = "nockerlInboxOne",
    )
    Icon(ThinChevronSign, contentDescription = null, modifier.rotate(turn), LocalNockerlColors.current.onCardMuted)
}

/** When they came. A screen reader hears nothing of it, because the list below it says all of that. */
@Composable
private fun Day(
    parts: Map<Int, InboxPart>,
    since: String,
) = Column(modifier = Modifier.clearAndSetSemantics {}.padding(start = BESIDE_DOT, top = Space.space5)) {
    val colors = LocalNockerlColors.current
    val highs = rememberHighs(parts)
    Spacer(
        Modifier.fillMaxWidth().height((LOW + 2).dp).drawBehind {
            val wide = size.width / density
            val peaks =
                highs.map { (part, high) ->
                    InboxPeak(placeOf(part, wide), high.value, isNew = parts[part]?.isNew ?: false)
                }
            val thick = Stroke(NockerlFloatingBorderWidth.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
            for (stroke in strokesOf(peaks, wide, LOW)) {
                val path = Path()
                stroke.points.forEachIndexed { at, (x, y) ->
                    if (at == 0) path.moveTo(x * density, y * density) else path.lineTo(x * density, y * density)
                }
                drawPath(path, if (stroke.isNew) colors.accentPrimary else colors.onCardMuted, style = thick)
            }
        },
    )
    Row(modifier = Modifier.fillMaxWidth().padding(top = Space.space1)) {
        val small = inboxSmall().copy(fontSize = 12.sp, lineHeight = 16.sp)
        Text(since, Modifier.weight(1f), style = small, color = colors.onCardMuted)
        Text("now", style = small, color = colors.onCardMuted)
    }
}

/** The peaks begin flat, and each one rises out of the line. */
@Composable
private fun rememberHighs(parts: Map<Int, InboxPart>): Map<Int, Animatable<Float, AnimationVector1D>> {
    val highs = remember { mutableStateMapOf<Int, Animatable<Float, AnimationVector1D>>() }
    LaunchedEffect(parts) {
        for (part in highs.keys + parts.keys) {
            val high = highs.getOrPut(part) { Animatable(0f) }
            launch { high.animateTo(parts[part]?.let { highOf(it.many) } ?: 0f, PEAKS) }
        }
    }
    return highs
}

/** The words of each one begin here, behind its dot. It is where the words of the row begin. */
private val BESIDE_DOT = 24.dp + Space.space3

/** Above the flat line is room for the highest peak and for the half of a stroke. */
private const val LOW = INBOX_PEAK + 2

private val PEAKS = spring<Float>(dampingRatio = 0.9f, stiffness = 380f)
