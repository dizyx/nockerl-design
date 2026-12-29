package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/**
 * **One call of a model,** in the opened model calls of a subagent: how it went, when it was, on which model, and what
 * is known about it. Everything else stands inside, and only exists while the call is open.
 *
 * Its rows break when there is no room, so nothing is ever cut off.
 *
 * @param name the model: "coder-small".
 * @param modifier outer modifier.
 * @param line stands behind the model, in gray: "local · iteration 3".
 * @param status how the call is doing.
 * @param statusText another word than ours for the status: "OK".
 * @param at when it was, ready to read: "2:03:41 PM".
 * @param facts what is known about it, in one line: "first output 640ms · 8.4s".
 * @param error what went wrong.
 * @param expanded whether the call is open, when the app keeps track of it.
 * @param defaultExpanded whether the call is open in the beginning.
 * @param onExpandedChange called when somebody opens or closes the call.
 * @param record what was sent and what came back, word for word. It opens below everything else, and only exists then.
 * @param recordLabel the words that open the [record]: "What was sent to the model".
 * @param content everything else about it: its values, its settings. Without anything to show, pass `null`, so that
 *   there is no arrow.
 */
@Composable
fun NockerlSubagentCall(
    name: String,
    modifier: Modifier = Modifier,
    line: String? = null,
    status: NockerlToolStatus = NockerlToolStatus.UNKNOWN,
    statusText: String? = null,
    at: String? = null,
    facts: String? = null,
    error: String? = null,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    record: (@Composable ColumnScope.() -> Unit)? = null,
    recordLabel: String = "Record",
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    var isOpenHere by rememberSaveable { mutableStateOf(defaultExpanded) }
    val canOpen = content != null || record != null
    val isOpen = canOpen && (expanded ?: isOpenHere)
    val place = rememberKeepsItsPlace()
    val word = statusText ?: status.word
    val said =
        listOfNotNull(name, line, at, word ?: status.label, facts?.let(::spokenTime), error)
            .filter { it.isNotBlank() }
            .joinToString()
    CardGround(CardLook(colors.cardSurface1, colors.cardHairline), modifier.fillMaxWidth().then(place.modifier)) {
        Column {
            Box {
                // The whole upper part, up to the edges of the card.
                Box(modifier = Modifier.matchParentSize(), propagateMinConstraints = true) {
                    CardButton(said, isNews = false, isOpen, canOpen) {
                        place.willChange()
                        isOpenHere = !isOpen
                        onExpandedChange?.invoke(!isOpen)
                    }
                }
                CompositionLocalProvider(LocalTextStyle provides InCardStyle) {
                    Column(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .clearAndSetSemantics {}
                                .heightIn(min = if (canOpen) 48.dp else 0.dp)
                                .padding(horizontal = SIDE, vertical = Space.space2),
                        verticalArrangement = Arrangement.spacedBy(Space.space1, Alignment.CenterVertically),
                    ) {
                        CallRow(name, line, status, word, at, isOpen.takeIf { canOpen })
                        if (facts != null) Text(text = facts, color = colors.onCardMuted)
                        if (error != null) Text(text = error, color = colors.softInk(colors.statusError))
                    }
                }
            }
            if (canOpen) {
                OpensBelow(isOpen, place) {
                    CallBody {
                        content?.invoke(this)
                        if (record != null) CallRecord(recordLabel, name, isFirst = content == null, record)
                    }
                }
            }
        }
    }
}

/** @param isOpen `null` for a call that cannot be opened. */
@Composable
private fun CallRow(
    name: String,
    line: String?,
    status: NockerlToolStatus,
    word: String?,
    at: String?,
    isOpen: Boolean?,
) {
    val colors = LocalNockerlColors.current
    val mono = MaterialTheme.typography.bodySmall.nockerlMono()
    Row(horizontalArrangement = Arrangement.spacedBy(Space.space2)) {
        Box(modifier = Modifier.weight(1f)) {
            FactRow {
                if (status.sign != null || word != null) {
                    Row {
                        val isGoingOn = status == NockerlToolStatus.RUNNING
                        SignChip(status.tone(colors), status.sign, isGoingOn, word, time = null)
                    }
                }
                if (at != null) Text(text = at, style = mono, color = colors.onCardMuted)
                Text(
                    text =
                        buildAnnotatedString {
                            append(name)
                            if (line != null) withStyle(SpanStyle(color = colors.onCardMuted)) { append(" · $line") }
                        },
                    style = mono,
                    color = colors.onCard,
                )
            }
        }
        if (isOpen != null) CallArrow(isOpen)
    }
}

@Composable
private fun CallArrow(isOpen: Boolean) {
    val turn by arrowTurn(isOpen)
    Icon(
        imageVector = ChevronSign,
        contentDescription = null,
        modifier = Modifier.padding(top = Space.space05).size(16.dp.grownWith(12.sp)).rotate(turn),
        tint = LocalNockerlColors.current.onCardMuted,
    )
}

/** What stands in an open call, below a thin line. */
@Composable
private fun CallBody(content: @Composable ColumnScope.() -> Unit) {
    CompositionLocalProvider(LocalTextStyle provides InCardStyle, LocalInCard provides true) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = SIDE)
                    .line(LocalNockerlColors.current.cardHairline, atTop = true)
                    .padding(top = EDGE + Space.space2, bottom = Space.space2),
            verticalArrangement = Arrangement.spacedBy(BETWEEN),
            content = content,
        )
    }
}

/**
 * What was sent and what came back. It is often very long, so it has a button of its own.
 *
 * @param about which call it is, for a screen reader.
 * @param isFirst whether nothing else stands above it.
 */
@Composable
private fun CallRecord(
    label: String,
    about: String,
    isFirst: Boolean,
    content: @Composable ColumnScope.() -> Unit,
) {
    var isOpen by rememberSaveable { mutableStateOf(false) }
    val place = rememberKeepsItsPlace()
    // The button has some free room above itself already.
    val up = if (isFirst) AROUND else BETWEEN + AROUND - Space.space2
    Column(modifier = place.modifier.higherBy(up)) {
        MoreButton(label, said = "$label: $about", isOpen) {
            place.willChange()
            isOpen = !isOpen
        }
        OpensBelow(isOpen, place) {
            Column(
                modifier = Modifier.padding(top = Space.space2),
                verticalArrangement = Arrangement.spacedBy(BETWEEN),
                content = content,
            )
        }
    }
}

/** It moves up, and needs so much less room. */
private fun Modifier.higherBy(up: Dp): Modifier =
    layout { measurable, space ->
        val (inside, by) = measurable.measure(space) to up.roundToPx()
        layout(inside.width, maxOf(0, inside.height - by)) { inside.place(0, -by) }
    }

private val SIDE = 10.dp

/** Between two parts of an open call. */
private val BETWEEN = 10.dp
