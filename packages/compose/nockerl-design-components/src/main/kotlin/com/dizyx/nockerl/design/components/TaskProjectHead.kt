package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** A project as it stands in the card. */
@Immutable
internal data class OpenProject(
    val project: NockerlTaskProject,
    val letters: String,
) {
    val id: String get() = project.id

    /** How many of its tasks are open, and how many of those wait. */
    val open: Int = countOf(project.tasks, project.more).open
    val waiting: Int = project.tasks.count { it.isWaiting }
}

/**
 * How large everything of a project is, and how much is free around it. In a wide card, all of it stands in one row. In a narrow
 * one, the mountains stand below the name.
 *
 * @param grown how much larger the letters of the system are.
 * @param digits how wide the largest number of all projects is, so that all mountains end at the same place.
 */
@Immutable
internal class ProjectSizes(
    val isWide: Boolean,
    grown: Float,
    digits: Dp,
) {
    /** So much is free at both sides of the card, and between two things. */
    val side: Dp = if (isWide) Space.space4 else Space.space3
    val sign: Dp = (if (isWide) 32.dp else 28.dp) * grown
    val number: Dp = maxOf((if (isWide) 34.dp else 28.dp) * grown, digits)

    /** The tasks begin where the name begins, and in a narrow card at its edge. */
    val tasks: Dp = if (isWide) side + sign + side else side
}

/** The sizes for a card, as soon as somebody knows how wide it is. Larger letters need more room, so a card is narrow earlier. */
@Immutable
internal data class ProjectRoom(
    private val grown: Float,
    private val digits: Dp,
    /** How high one line of a name is. */
    val line: Dp,
) {
    private val wide = ProjectSizes(isWide = true, grown, digits)
    private val narrow = ProjectSizes(isWide = false, grown, digits)
    val name: Dp = NAME * grown

    fun sizesIn(width: Dp): ProjectSizes = if (width >= ONE_ROW + WORDS * (grown - 1)) wide else narrow

    private companion object {
        val NAME = 200.dp

        /** From here on, a card has all of it in one row. So much of that are the sign, the name, the number and the arrow. */
        val ONE_ROW = 600.dp
        val WORDS = 286.dp
    }
}

/** @param digits how many the largest number of all projects has. */
@Composable
internal fun rememberProjectRoom(digits: Int): ProjectRoom {
    val measurer = rememberTextMeasurer(cacheSize = 1)
    val (density, style) = LocalDensity.current to projectWords()
    val line = style.lineInDp()
    return remember(measurer, density, style, line, digits) {
        val wide = measurer.measure("0".repeat(digits), style).size.width
        with(density) { ProjectRoom(grown = 16.sp.toDp() / 16.dp, digits = wide.toDp(), line) }
    }
}

/**
 * A project: its sign, its name, all of its tasks as mountains, how many are open, and an arrow. All of it is one button, and it
 * is as wide as the card.
 */
@Composable
internal fun TaskProjectHead(
    of: OpenProject,
    isOpen: Boolean,
    room: ProjectRoom,
    onClick: () -> Unit,
) {
    val (project, words) = of.project to projectWords()
    val touches = remember { MutableInteractionSource() }
    Layout(
        contents =
            listOf(
                { ProjectSign(of) },
                // Which one of the two there is depends on how wide the card is.
                { ProjectName(project.name, words.copy(fontSize = 18.sp)) },
                { ProjectName(project.name, words) },
                { GrayWords(chartNumber(of.open)) },
                { ProjectArrow(isOpen) },
                { NockerlTaskRange(project.tasks, more = project.more) },
            ),
        modifier =
            Modifier
                .feelsFinger(touches, beside = { (TASK_LIGHT - room.sizesIn(size.width.toDp()).side).toPx() })
                .clickable(touches, indication = null, role = Role.Button, onClick = onClick)
                .clearAndSetSemantics {
                    contentDescription = projectSaid(project.name, of.open, of.waiting)
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                },
        measurePolicy = remember(room) { ProjectLayout(room) },
    )
}

/** The letters of a project, its icon, or its picture. */
@Composable
private fun ProjectSign(of: OpenProject) {
    val ink = LocalNockerlColors.current.onCardMuted
    val (icon, picture) = of.project.icon to of.project.picture
    when {
        // Whatever size it has, it gets this one.
        picture != null -> Box(Modifier.size(PICTURE.grownWith(16.sp)), propagateMinConstraints = true) { picture() }
        icon != null -> Icon(icon, contentDescription = null, Modifier.size(ICON.grownWith(16.sp)), tint = ink)
        else -> GrayWords(of.letters)
    }
}

@Composable
private fun GrayWords(words: String) {
    Text(words, style = projectWords(), color = LocalNockerlColors.current.onCardMuted, maxLines = 1, softWrap = false)
}

@Composable
private fun ProjectName(
    name: String,
    style: TextStyle,
) {
    val ink = LocalNockerlColors.current.onCard
    Text(name, style = style, color = ink, overflow = TextOverflow.Ellipsis, maxLines = 2)
}

@Composable
private fun ProjectArrow(isOpen: Boolean) {
    val turn =
        animateFloatAsState(
            targetValue = if (isOpen) 180f else 0f,
            animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
            label = "nockerlTaskProject",
        )
    Icon(
        imageVector = ThinChevronSign,
        contentDescription = null,
        modifier = Modifier.size(ICON.grownWith(16.sp)).graphicsLayer { rotationZ = turn.value },
        tint = LocalNockerlColors.current.onCardMuted,
    )
}

private class ProjectLayout(
    private val room: ProjectRoom,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (sign, large, small, number, arrow) = parts.map { it.single() }
        val range = parts.last().single()
        val isEndless = width == Constraints.Infinity
        val sizes = room.sizesIn(if (isEndless) Dp.Infinity else width.toDp())
        val (side, column) = sizes.side.roundToPx() to sizes.sign.roundToPx()
        for (one in listOf(sign, number, arrow)) one.fit(Constraints.Infinity)
        val from = side + column + side
        val behind = side + sizes.number.roundToPx() + side + arrow.width + side
        val name = if (sizes.isWide) large.fit(room.name.roundToPx()) else small.fit(width.without(from + behind))
        // Whoever asks how wide it would like to be hears it without any mountains.
        val wide = if (isEndless) from + name.width + behind else width
        val end = wide - side - arrow.width - side

        /** What stands beside the name has its middle there. */
        fun beside(middle: Float) {
            fun Part.stands(x: Int) = at(x, (middle - height / 2f).roundToInt())
            sign.stands(side + (column - sign.width) / 2)
            number.stands(end - number.width)
            arrow.stands(end + side)
        }
        val mountains = RANGE.roundToPx()
        if (sizes.isWide) {
            val above = ONE_ABOVE.roundToPx()
            val high = maxOf(ONE_HIGH.roundToPx(), above + name.height)
            beside(middle = (above + high) / 2f)
            name.at(from, (above + high - name.height) / 2)
            val start = from + room.name.roundToPx() + side
            range.fill(IntSize(maxOf(0, wide - behind - start), mountains))
            range.at(start, high - ONE_BELOW.roundToPx() - mountains)
            return IntSize(wide, high)
        }
        val above = ABOVE.roundToPx()
        // A name can have two lines. The others stand beside its first one.
        beside(middle = above + room.line.toPx() / 2)
        name.at(from, above)
        val top = above + name.height + BELOW_NAME.roundToPx()
        range.fill(IntSize(maxOf(0, wide - side - from), mountains)).at(from, top)
        return IntSize(wide, top + mountains + BELOW.roundToPx())
    }
}

/** So high is a project that nobody has seen yet, in a window that is a phone, and in a larger one. */
@Composable
internal fun projectGuess(): Dp =
    if (isWindowNarrow()) ABOVE + projectWords().lineInDp() + BELOW_NAME + RANGE + BELOW else ONE_HIGH

/** Letters, names and numbers. */
@Composable
private fun projectWords(): TextStyle = taskName().copy(fontSize = 16.sp)

private val PICTURE = 26.dp
private val ICON = 20.dp
private val RANGE = TasksOnLine.HIGH.dp

/** In one row, so much is free above everything but the mountains, and so little below those. */
private val ONE_HIGH = 64.dp
private val ONE_ABOVE = 10.dp
private val ONE_BELOW = 2.dp

/** The same when the mountains stand below the name. */
private val ABOVE = 14.dp
private val BELOW_NAME = 8.dp
private val BELOW = 24.dp
