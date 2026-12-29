package com.dizyx.nockerl.design.components

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * What runs, one row for each. It hangs on the lower shoulder and comes out behind the message row. When there are more
 * rows than room, it scrolls.
 *
 * @param isLive whether somebody can use it. While it closes there is nothing to find and nothing to press.
 */
@Composable
internal fun JobRows(
    state: MessageBoxState,
    isLive: Boolean,
) {
    val quiet = if (isLive) Modifier else Modifier.clearAndSetSemantics {}
    Box(modifier = Modifier.clipToBounds().then(quiet)) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .graphicsLayer {
                        state.frame
                        translationY = state.behind
                    }.verticalScroll(rememberScrollState())
                    .padding(start = BESIDE_LIST, top = FREE_ABOVE, end = BESIDE_LIST),
        ) {
            for (row in state.rows) key(row.job.id) { JobRow(state, row, isLive) }
        }
    }
}

/** A row is as high as its spring says, and the box is always as high as its rows. */
@Composable
private fun JobRow(
    state: MessageBoxState,
    row: JobState,
    isLive: Boolean,
) {
    val job = row.job
    val colors = LocalNockerlColors.current
    val words = remember(job.line) { AnnotatedString(job.line).asShown() }
    val said = listOfNotNull(words.said(), job.time?.let(::spokenTime), if (job.repeats) "repeats" else null)
    var hasNoRoom by remember { mutableStateOf(false) }
    Box(
        modifier =
            Modifier
                .fillMaxWidth()
                .passesFocusOn(state, state.running, isLive && row.isThere)
                .clipToBounds()
                .graphicsLayer {
                    state.contentFrame
                    alpha = softly(row.seen, 0.45, 1.0).toFloat()
                }.layout { measurable, space ->
                    val all = measurable.measure(space.copy(minHeight = 0))
                    row.high.measured(all.height.toDouble())
                    state.contentFrame
                    layout(all.width, row.height.roundToInt()) { all.place(0, 0) }
                }.drawBehind {
                    state.contentFrame
                    val line = Size(size.width, EDGE.roundToPx().toFloat())
                    drawRect(colors.cardHairline, size = line, alpha = state.seenAbove(row).toFloat())
                },
    ) {
        Row(
            modifier =
                Modifier
                    .onTap(row, canShowAll = hasNoRoom || row.isInFull, isLive)
                    .semantics(mergeDescendants = true) { contentDescription = said.joinToString() }
                    .fillMaxWidth()
                    .heightIn(min = 44.dp)
                    .padding(vertical = Space.space2),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            CardTile(job.family.color(colors), job.icon)
            Text(
                text = words,
                modifier = Modifier.weight(1f).clearAndSetSemantics {},
                style = small(13, 18),
                color = colors.onChrome,
                maxLines = if (row.isInFull) Int.MAX_VALUE else 1,
                overflow = TextOverflow.Ellipsis,
                inlineContent = labelsIn(words, 13.sp),
                onTextLayout = { if (!row.isInFull) hasNoRoom = it.isCutOff() },
            )
            JobTime(job)
            if (job.onStop != null) StopJob(words.said(), job.stopping, isLive, job.onStop)
        }
    }
}

/**
 * The first tap shows all of the words. After that, or when they have room, it leads to where the job was started. A
 * screen reader reads all of them anyway, so there the row always leads on.
 */
private fun Modifier.onTap(
    row: JobState,
    canShowAll: Boolean,
    isLive: Boolean,
): Modifier {
    val open = row.job.onOpen
    val showsAll = canShowAll && !(row.isInFull && open != null)
    val tap = if (showsAll) ({ row.isInFull = !row.isInFull }) else open ?: return this
    val label =
        if (open != null) {
            null
        } else if (row.isInFull) {
            "Show less"
        } else {
            "Show all of it"
        }
    val said = if (open == null) Modifier else Modifier.semantics { onClick { true.also { open() } } }
    return this then said.clickable(enabled = isLive, onClickLabel = label, role = Role.Button, onClick = tap)
}

/** How much of the rows above it one sees. The first one has no line at its top. */
private fun MessageBoxState.seenAbove(row: JobState): Double {
    var above = 0.0
    for (other in rows) {
        if (other === row) return minOf(above, row.seen)
        above = max(above, other.seen)
    }
    return 0.0
}

@Composable
private fun JobTime(job: NockerlRunningJob) {
    val gray = LocalNockerlColors.current.onChromeMuted
    if (job.time == null && !job.repeats) return
    Row(
        modifier = Modifier.clearAndSetSemantics {},
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (job.repeats) {
            Icon(RepeatSign, contentDescription = null, Modifier.size(12.dp.grownWith(12.sp)), tint = gray)
        }
        if (job.time != null) {
            Text(
                text = job.time,
                style = small(12, 16).nockerlMono(),
                color = gray,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

/** The button beside a job. It is smaller than a [NockerlButton] can be, and a finger can hit more than one sees. */
@Composable
private fun StopJob(
    about: String,
    isStopping: Boolean,
    isLive: Boolean,
    onStop: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val shape = RoundedCornerShape(10.dp)
    val word = if (isStopping) "Stopping" else "Stop"
    val ink = if (isStopping) colors.onChromeMuted else colors.onChrome
    Row(
        modifier =
            Modifier
                .clip(shape)
                .border(EDGE, colors.cardHairline, shape)
                .semantics { contentDescription = "$word $about" }
                .clickable(enabled = isLive && !isStopping, role = Role.Button, onClick = onStop)
                .heightIn(min = 28.dp)
                .padding(horizontal = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(SquareSign, contentDescription = null, Modifier.size(11.dp.grownWith(12.sp)), tint = ink)
        Text(
            text = word,
            modifier = Modifier.clearAndSetSemantics {},
            style = small(12, 16),
            fontWeight = NockerlLabelWeight,
            color = ink,
            maxLines = 1,
            softWrap = false,
        )
    }
}

@Composable
private fun small(
    size: Int,
    line: Int,
): TextStyle =
    MaterialTheme.typography.bodySmall
        .copy(fontSize = size.sp, lineHeight = line.sp)
        .withFullLines()

/** Free above the first row. The tag reaches into it. */
private val FREE_ABOVE = 10.dp
