package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/** The color of a bar in a [NockerlBarList]. Every other one is gray. */
enum class NockerlBarTone {
    /** Cyan, for what runs right now. */
    RUNS,

    /** Yellow, for what is nearly full or empty. */
    WAITS,

    /** Red. */
    URGENT,
}

/**
 * One row of a [NockerlBarList].
 *
 * @property id what it is, different from all others.
 * @property label its name.
 * @property value how many there are.
 * @property said what stands there in place of the number, such as "€ 41".
 * @property icon a sign in front of the name, at most 20 high. It is gray, unless it has a color of its own.
 * @property tone the color of the bar.
 */
@Immutable
data class NockerlBarRow(
    val id: String,
    val label: String,
    val value: Number,
    val said: String? = null,
    val icon: (@Composable () -> Unit)? = null,
    val tone: NockerlBarTone? = null,
)

/**
 * How many there are of a few things: a name, its number, and a bar below them that is as wide as the card. For parts of a
 * whole, and for things that one compares in a small card.
 *
 * The longest bar has the largest value. What is over and would make all others tiny is one quiet line below them, without
 * a bar. The card, its title and its sum belong to the app.
 *
 * ```
 * NockerlBarList(
 *     bars = listOf(
 *         NockerlBarRow("todo", "To do", 113),
 *         NockerlBarRow("inProgress", "In progress", 32, tone = NockerlBarTone.RUNS),
 *     ),
 *     over = "2,967 done",
 *     contentDescription = "Open tasks",
 * )
 * ```
 *
 * @param bars the rows, from the top to the bottom.
 * @param modifier for the list.
 * @param over one quiet line below them, for what is over and would make all others tiny, such as "2,967 done".
 * @param max the value of a bar that is as wide as the card. Without it, that is the largest one.
 * @param valueFormat makes the words out of a number. Without it, 2967 is "2,967".
 * @param onOpen makes every row a button, and is called with the [id][NockerlBarRow.id] of the one that somebody has tapped.
 * @param contentDescription what a screen reader calls the list, such as "Open tasks".
 */
@Composable
fun NockerlBarList(
    bars: List<NockerlBarRow>,
    modifier: Modifier = Modifier,
    over: String? = null,
    max: Number? = null,
    valueFormat: (Number) -> String = ::chartNumber,
    onOpen: ((String) -> Unit)? = null,
    contentDescription: String? = null,
) {
    val top = topOf(bars.map { it.value }, max)
    val said =
        Modifier.semantics {
            isTraversalGroup = true
            contentDescription?.let { this.contentDescription = it }
        }
    Column(modifier = modifier.fillMaxWidth().then(said), verticalArrangement = Arrangement.spacedBy(Space.space3)) {
        for (bar in bars) {
            key(bar.id) { Bar(bar, bar.part(top), bar.said ?: valueFormat(bar.value), onOpen?.let { { it(bar.id) } }) }
        }
        over?.let {
            Text(
                text = it,
                modifier = Modifier.padding(top = Space.space05),
                style = MaterialTheme.typography.bodyMedium,
                color = LocalNockerlColors.current.onCardMuted,
            )
        }
    }
}

/** How much of the largest one it is, from 0 to 1. */
private fun NockerlBarRow.part(top: Double): Float =
    if (top > 0) (value.toDouble() / top).coerceIn(0.0, 1.0).toFloat() else 0f

@Composable
private fun Bar(
    bar: NockerlBarRow,
    part: Float,
    number: String,
    onOpen: (() -> Unit)?,
) {
    val touches = remember { MutableInteractionSource() }
    val button =
        if (onOpen == null) {
            // Its name and its number are one thing to say.
            Modifier.semantics(mergeDescendants = true) {}
        } else {
            Modifier.clickable(touches, indication = null, role = Role.Button, onClick = onOpen)
        }
    Box(modifier = button) {
        if (onOpen != null) BarGround(touches, Modifier.matchParentSize())
        Column(verticalArrangement = Arrangement.spacedBy(BETWEEN)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Space.space2)) {
                bar.icon?.let { BarSign(it) }
                val style = MaterialTheme.typography.bodyMedium.withFullLines()
                val ink = LocalNockerlColors.current.onCard
                Text(text = bar.label, modifier = Modifier.weight(1f), style = style, color = ink)
                Text(text = number, style = style, color = ink, softWrap = false)
            }
            BarLine(bar.tone, part)
        }
    }
}

/** As a button, a row has a ground. It goes as far as the middle between two rows, and that takes no room. */
@Composable
private fun BarGround(
    touches: MutableInteractionSource,
    modifier: Modifier,
) {
    val isFocused by touches.collectIsFocusedAsState()
    val shape = RoundedCornerShape(Radius.small)
    val ground = modifier.beyond(Space.space2, aboveAndBelow = BETWEEN).clip(shape)
    val ring =
        if (isFocused) {
            Modifier.border(
                Space.space05,
                LocalNockerlColors.current.accentPrimary,
                shape,
            )
        } else {
            Modifier
        }
    Spacer(modifier = ground.indication(touches, LocalIndication.current).then(ring))
}

@Composable
private fun BarSign(icon: @Composable () -> Unit) {
    val large = Space.space5.grownWith(14.sp)
    Box(modifier = Modifier.size(large), contentAlignment = Alignment.Center) {
        Box(modifier = Modifier.sizeIn(maxWidth = large, maxHeight = large)) {
            CompositionLocalProvider(LocalContentColor provides LocalNockerlColors.current.onCardMuted, content = icon)
        }
    }
}

/** The bar on its track. When its value changes, only its length does. */
@Composable
private fun BarLine(
    tone: NockerlBarTone?,
    part: Float,
) {
    val colors = LocalNockerlColors.current
    val ink =
        when (tone) {
            NockerlBarTone.RUNS -> colors.accentPrimary
            NockerlBarTone.WAITS -> colors.statusWarning
            NockerlBarTone.URGENT -> colors.statusError
            null -> colors.onCardMuted
        }
    val time = NockerlMotionDuration.slowMs
    val long by animateFloatAsState(part, tween(time, easing = NockerlMotionEasing.standard), label = "bar")
    // The smallest one can still be seen, and a zero is an empty track.
    val least by animateDpAsState(
        targetValue = if (part > 0) Space.space1 else 0.dp,
        animationSpec = tween(time, easing = NockerlMotionEasing.standard),
        label = "barAtLeast",
    )
    val track = colors.onCard.copy(alpha = TRACK)
    Spacer(
        modifier =
            Modifier.fillMaxWidth().height(Space.space1).drawBehind {
                val round = CornerRadius(Radius.track.toPx())
                drawRoundRect(color = track, cornerRadius = round)
                val wide = maxOf(least.toPx(), long * size.width)
                val from = if (layoutDirection == LayoutDirection.Ltr) 0f else size.width - wide
                if (wide > 0) drawRoundRect(ink, Offset(from, 0f), Size(wide, size.height), round)
            },
    )
}

/** Between the name and its bar, and half of what is between two rows. */
private val BETWEEN = 6.dp

/** So much of the ink of the card has the track of a bar. */
private const val TRACK = 0.08f
