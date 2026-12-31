package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.State
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration

/** Everything that the things in the open filter have in common. */
internal class FilterHolds(
    val state: FilterState,
    val motion: FilterMotion,
    val focus: FilterFocus,
) {
    /** Where the search is, as long as it is there. */
    var field: LayoutCoordinates? = null
}

/** A row of the card. It comes from below, and the upper one goes along with the edge of the card. */
@Composable
internal fun Modifier.asRow(
    row: FilterRow,
    motion: FilterMotion,
): Modifier {
    DisposableEffect(row, motion) {
        motion.enters(row)
        onDispose { motion.leaves(row) }
    }
    return onPlaced {
        row.outside = it
        motion.moved()
    }.graphicsLayer {
        // Nothing in it lies on something else, so each thing can fade by itself.
        compositingStrategy = CompositingStrategy.ModulateAlpha
        alpha = motion.seen(row).toFloat()
        translationY = motion.down(row).dp.toPx()
    }.onPlaced { row.inside = it }
}

/** Comes and goes together with a row, and stands beside it. */
internal fun Modifier.movesWith(
    row: FilterRow,
    motion: FilterMotion,
): Modifier =
    graphicsLayer {
        alpha = motion.seen(row).toFloat()
        translationY = motion.down(row).dp.toPx()
    }

/**
 * Something in the card that somebody can choose. The whole card hears a finger, because that slides from one to the next.
 * So this is for the keyboard and for a screen reader.
 *
 * @param isOne only one of these can be chosen. Otherwise each one is a switch.
 * @param pale how much one sees of it at most.
 * @param comes how much of it is there, when it has just come.
 */
@Composable
internal fun Modifier.asThing(
    item: FilterItem,
    holds: FilterHolds,
    says: String,
    isOn: Boolean,
    isOne: Boolean,
    pale: Float = 1f,
    comes: () -> Float = { 1f },
): Modifier {
    val (state, motion) = holds.state to holds.motion
    DisposableEffect(item, motion) {
        motion.enters(item)
        onDispose { motion.leaves(item) }
    }
    return onPlaced {
        item.touch = it
        motion.moved()
    }.then(holds.focus.reaches(item))
        .graphicsLayer {
            compositingStrategy = CompositingStrategy.ModulateAlpha
            val part = comes()
            alpha = (motion.seen(item) * pale * part).toFloat()
            translationX = motion.aside(item).dp.toPx()
            translationY = (1 - part) * 8.dp.toPx()
        }.focusable(interactionSource = item.keys)
        .clearAndSetSemantics {
            contentDescription = says
            if (isOne) {
                role = Role.RadioButton
                selected = isOn
            } else {
                role = Role.Checkbox
                toggleableState = ToggleableState(isOn)
                onLongClick("Add it to the others") {
                    state.choose(item.pick, adds = true)
                    true
                }
            }
            onClick {
                state.choose(item.pick)
                true
            }
        }
}

/** The name of a group, or "All". Its outline lies outside of the words, so that those begin where everything else does. */
@Composable
internal fun FilterName(
    label: String,
    item: FilterItem,
    holds: FilterHolds,
    style: TextStyle,
    color: Color,
    modifier: Modifier = Modifier,
    count: Int? = null,
) {
    val isOn = holds.state.marked.pickOfWhose == item.pick
    val colors = LocalNockerlColors.current
    val (cyan, words) = colors.accentPrimary to turnsTo(if (isOn) colors.accentPrimary else color)
    Box(
        modifier.asThing(item, holds, label, isOn, isOne = true).heightIn(min = FINGER_HIGH),
        contentAlignment = Alignment.CenterStart,
    ) {
        Row(
            Modifier
                .onPlaced {
                    item.place = it
                    holds.motion.moved()
                }.ringForKeys(item.keys, NockerlButtonRadius)
                .drawBehind { if (isOn && !item.canHave()) outline(cyan) }
                .padding(horizontal = BESIDE_NAME),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            FilterWords(label, style, words)
            if (count != null) {
                Spacer(Modifier.width(8.dp))
                FilterWords("$count", lightStyle(14.sp, 20.sp), turnsTo(colors.onChromeMuted))
            }
        }
    }
}

/**
 * A project on a phone: its name stands below its sign.
 *
 * @param comes how much of it is there, when it has just come.
 */
@Composable
internal fun FilterTile(
    project: FilterProject,
    item: FilterItem,
    holds: FilterHolds,
    modifier: Modifier = Modifier,
    comes: () -> Float = { 1f },
) {
    val colors = LocalNockerlColors.current
    val isOn = project.id in holds.state.marked.projects
    val sign = TILE_SIGN.grownWith(TILE_LETTERS)
    Column(
        modifier
            .asProject(project, item, holds, isOn, comes = comes)
            .heightIn(min = 76.dp)
            .padding(start = 1.dp, end = 1.dp, top = 11.dp, bottom = 9.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        val letters = turnsTo(if (isOn) colors.accentPrimary else colors.onChrome)
        // A picture stays as large as it is, and its name stands on one line with the ones of its neighbors.
        Box(Modifier.height(sign), contentAlignment = Alignment.Center) {
            FilterSign(
                project,
                if (project.picture == null) sign else TILE_SIGN,
                lightStyle(TILE_LETTERS, 28.sp),
                letters,
                ring = RING_BELOW.aroundLetters(TILE_LETTERS).takeIf { project.works },
            )
        }
        ProjectName(
            project.calls,
            lightStyle(12.sp, 15.sp).copy(textAlign = TextAlign.Center, lineBreak = LineBreak.Heading),
            turnsTo(if (isOn) colors.accentPrimary else colors.onChromeMuted),
        )
    }
}

/** A project beside all the others: its name stands after its sign. With enough room, both are a little larger. */
@Composable
internal fun FilterLine(
    project: FilterProject,
    item: FilterItem,
    holds: FilterHolds,
    isFull: Boolean,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val state = holds.state
    val isOn = project.id in state.marked.projects
    val isPale = !state.words.isNullOrBlank() && project !in state.found
    val (letters, line) = if (isFull) 14.sp to 17.sp else 13.sp to 16.sp
    Row(
        modifier
            .asProject(project, item, holds, isOn, if (isPale) NOT_FOUND else 1f)
            .heightIn(min = FINGER_HIGH)
            .padding(start = 3.dp, end = if (isFull) 8.dp else 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (isFull) 9.dp else 7.dp),
    ) {
        Box(Modifier.width(LINE_SIGN.grownWith(letters)), contentAlignment = Alignment.Center) {
            FilterSign(
                project,
                if (project.picture == null) TILE_SIGN.grownWith(letters) else TILE_SIGN,
                lightStyle(letters, 20.sp),
                turnsTo(if (isOn) colors.accentPrimary else colors.onChromeMuted),
                ring = RING_BESIDE.aroundLetters(letters).takeIf { project.works },
            )
        }
        ProjectName(
            project.calls,
            lightStyle(letters, line),
            turnsTo(if (isOn) colors.accentPrimary else colors.onChrome),
            if (isFull) Modifier.widthIn(max = NAME_WIDE.grownWith(letters)) else Modifier,
        )
    }
}

/** A ring has room around the letters in it. So when those get larger, it only needs half of that. */
@Composable
private fun Dp.aroundLetters(size: TextUnit): Dp = this + (TILE_SIGN.grownWith(size) - TILE_SIGN) / 2

/** A kind. Its word comes as soon as the signs are far enough apart. */
@Composable
internal fun FilterKindThing(
    label: String,
    says: String,
    icon: ImageVector,
    isEmpty: Boolean,
    item: FilterItem,
    holds: FilterHolds,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val isOn = holds.state.marked.pickOfKind == item.pick
    Column(
        modifier
            .asThing(item, holds, says, isOn, isOne = true, pale = if (isEmpty && !isOn) EMPTY else 1f)
            .ringForKeys(item.keys, NockerlButtonRadius)
            .heightIn(min = 60.dp)
            .padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterVertically),
    ) {
        FilterArt(icon, FILTER_ART, turnsTo(if (isOn) colors.accentPrimary else colors.onChrome))
        FilterWords(
            label,
            lightStyle(12.sp, 16.sp),
            turnsTo(if (isOn) colors.accentPrimary else colors.onChromeMuted),
            Modifier.graphicsLayer { alpha = holds.motion.wordsSeen(item.row).toFloat() },
        )
    }
}

@Composable
private fun Modifier.asProject(
    project: FilterProject,
    item: FilterItem,
    holds: FilterHolds,
    isOn: Boolean,
    pale: Float = 1f,
    comes: () -> Float = { 1f },
): Modifier {
    val cyan = LocalNockerlColors.current.accentPrimary
    val hasOwn = isOn && holds.state.marked.hasSeveral
    val says = if (project.works) "${project.name}, works" else project.name
    return asThing(item, holds, says, isOn, isOne = false, pale, comes)
        .ringForKeys(item.keys, NockerlButtonRadius)
        .drawBehind { if (hasOwn) outline(cyan) }
}

/** Two words can stand below each other. One long word is cut off. */
@Composable
private fun ProjectName(
    name: String,
    style: TextStyle,
    color: State<Color>,
    modifier: Modifier = Modifier,
) = FilterWords(name, style, color, modifier, maxLines = if (' ' in name) 2 else 1)

/** Its color, on its way to another one. */
@Composable
private fun turnsTo(color: Color): State<Color> =
    animateColorAsState(color, tween(NockerlMotionDuration.fastMs), label = "nockerlFilterColor")

@Composable
internal fun lightStyle(
    size: TextUnit,
    line: TextUnit,
): TextStyle =
    MaterialTheme.typography.bodyMedium.copy(fontSize = size, lineHeight = line, fontWeight = FontWeight.Light)

/** The cyan outline around what is chosen. */
internal fun DrawScope.outline(
    cyan: Color,
    at: Offset = Offset.Zero,
    size: Size = this.size,
    alpha: Float = 1f,
) {
    val thick = NockerlFloatingBorderWidth.toPx()
    if (size.width <= thick || size.height <= thick) return
    drawRoundRect(
        cyan,
        at + Offset(thick / 2, thick / 2),
        Size(size.width - thick, size.height - thick),
        CornerRadius(NockerlButtonRadius.toPx() - thick / 2),
        Stroke(thick),
        alpha * OUTLINE,
    )
}

/** So high is everything that a finger can hit. */
internal val FINGER_HIGH = 48.dp

/** A name of a group begins where its words do, so its outline lies outside of that. */
internal val BESIDE_NAME = 11.dp

private val TILE_SIGN = 28.dp
private val TILE_LETTERS = 16.sp
private val LINE_SIGN = 32.dp
private val NAME_WIDE = 122.dp

/** The ring around a sign that works. */
private val RING_BELOW = 42.dp
private val RING_BESIDE = 33.dp

/** There is nothing of that kind, or that project does not fit to the words. */
private const val EMPTY = 0.34f
private const val NOT_FOUND = 0.2f
private const val OUTLINE = 0.7f
