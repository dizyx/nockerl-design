package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.softInk
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

/**
 * A question in the box: what it asks, what it is about, and the answers. Like the list, it hangs on the lower shoulder
 * and comes out behind the message row. Without room, only the middle of it scrolls, so the answers are always in view.
 *
 * @param isLive whether somebody can use it. While it closes there is nothing to find and nothing to press.
 */
@Composable
internal fun QuestionInBox(
    state: MessageBoxState,
    isLive: Boolean,
) {
    val says = state.question.says ?: return
    val counts = rememberCounts(says.id, isLive)
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .passesFocusOn(state, state.question, isLive)
                .then(if (isLive) Modifier else Modifier.clearAndSetSemantics {})
                .hangs(state)
                .padding(start = BESIDE_LIST, top = 20.dp, end = BESIDE_LIST, bottom = BESIDE_ANSWERS),
    ) {
        QuestionHead(says, isLive)
        if (says.content != null) {
            Spacer(Modifier.height(10.dp))
            // Another question begins at its top.
            key(says.id) {
                val scroll = rememberScrollState()
                val place = Modifier.weight(1f, fill = false).fillMaxWidth()
                Box(place.cutsThroughALine(scroll).verticalScroll(scroll)) { says.content() }
            }
        }
        if (says.riskNote != null) RiskNote(says.riskNote)
        Spacer(Modifier.height(BESIDE_ANSWERS))
        Box(Modifier.align(Alignment.End).holds(!counts)) { says.actions() }
    }
}

/**
 * Whether an answer counts already. In the first moment a tap or a key was meant for something else: for what was here
 * before, or for the question before this one.
 */
@Composable
private fun rememberCounts(
    id: String,
    isLive: Boolean,
): Boolean {
    var counts by remember(id, isLive) { mutableStateOf(false) }
    LaunchedEffect(id, isLive) {
        if (!isLive) return@LaunchedEffect
        delay(TOO_SOON)
        counts = true
    }
    return counts
}

/** Keeps every tap away from what is inside, and every key that presses a button. It looks as always. */
private fun Modifier.holds(isHeld: Boolean): Modifier =
    if (!isHeld) {
        this
    } else {
        onPreviewKeyEvent { it.key in Presses }.pointerInput(Unit) {
            awaitPointerEventScope {
                while (true) awaitPointerEvent(PointerEventPass.Initial).changes.forEach { it.consume() }
            }
        }
    }

/** It comes out from behind the message row. When another question is higher or lower, it gets there with a movement. */
private fun Modifier.hangs(state: MessageBoxState): Modifier =
    graphicsLayer {
        state.frame
        translationY = state.behind
    }.layout { measurable, space ->
        val all = measurable.measure(space)
        state.asked.measured(all.height.toDouble())
        state.contentFrame
        layout(all.width, state.asked.at.roundToInt()) { all.place(0, 0) }
    }

@Composable
private fun QuestionHead(
    says: NockerlQuestion,
    isLive: Boolean,
) {
    val colors = LocalNockerlColors.current
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier.size(24.dp.grownWith(LETTERS)).background(colors.statusWarning, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(HandSign, contentDescription = null, Modifier.size(14.dp.grownWith(LETTERS)), tint = SignOnTile)
        }
        Text(
            text = says.title,
            modifier = Modifier.weight(1f).padding(horizontal = 9.dp).semantics { heading() },
            style = MaterialTheme.typography.bodyMedium.withFullLines(),
            fontWeight = NockerlLabelWeight,
            color = colors.onCard,
        )
        if (says.of > 1) Several(says.at, says.of, says.onMove.takeIf { isLive })
    }
}

/** "1 of 3", with an arrow back and one further. */
@Composable
private fun Several(
    at: Int,
    of: Int,
    onMove: ((Int) -> Unit)?,
) {
    val gray = LocalNockerlColors.current.onCardMuted
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        if (onMove != null) MoveArrow("The question before", turn = 90f, isOn = at > 1) { onMove(at - 1) }
        Text(
            text = "$at of $of",
            style = MaterialTheme.typography.bodySmall.withFullLines(),
            color = gray,
            maxLines = 1,
            softWrap = false,
        )
        if (onMove != null) MoveArrow("The next question", turn = -90f, isOn = at < of) { onMove(at + 1) }
    }
}

@Composable
private fun MoveArrow(
    name: String,
    turn: Float,
    isOn: Boolean,
    onClick: () -> Unit,
) {
    val gray = LocalNockerlColors.current.onCardMuted
    Icon(
        imageVector = ChevronSign,
        contentDescription = name,
        modifier = Modifier.clickable(enabled = isOn, role = Role.Button, onClick = onClick).size(14.dp).rotate(turn),
        tint = if (isOn) gray else gray.copy(alpha = gray.alpha * DISABLED_ALPHA),
    )
}

/** What cannot be undone. */
@Composable
private fun RiskNote(words: String) {
    val colors = LocalNockerlColors.current
    Row(
        modifier = Modifier.padding(top = 9.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        val high = 14.dp.grownWith(12.sp)
        val place = Modifier.padding(top = 1.dp).size(high)
        Icon(TriangleSign, contentDescription = null, modifier = place, tint = colors.accentWarm)
        Text(
            text = words,
            style = MaterialTheme.typography.bodySmall.withFullLines(),
            fontWeight = NockerlLabelWeight,
            color = colors.softInk(colors.accentWarm),
        )
    }
}

/**
 * When not all of it has room, its lower edge goes through the middle of a line. So one sees that there is more. The
 * lines are the ones of a code block.
 */
private fun Modifier.cutsThroughALine(scroll: ScrollState): Modifier =
    layout { measurable, space ->
        val line = 18.sp.roundToPx()
        val first = 11.dp.roundToPx() + line / 2
        val cut = first + ((space.maxHeight - first) / line).coerceAtLeast(0) * line
        // How much is hidden is not known before the first time.
        val isLong = scroll.maxValue in 1..<Int.MAX_VALUE
        val all = measurable.measure(if (isLong) space.copy(maxHeight = cut.coerceAtMost(space.maxHeight)) else space)
        layout(all.width, all.height) { all.place(0, 0) }
    }

/** The keys that press a button. */
private val Presses = setOf(Key.Enter, Key.NumPadEnter, Key.Spacebar, Key.DirectionCenter)

/** So many milliseconds after a question has come, a tap or a key still belongs to what was before. */
private const val TOO_SOON = 700L

/** Free above and below the answers, together with the 4 of the area for a finger around each button: 12. */
private val BESIDE_ANSWERS = 8.dp

/** The letters of the title. */
private val LETTERS = 14.sp
