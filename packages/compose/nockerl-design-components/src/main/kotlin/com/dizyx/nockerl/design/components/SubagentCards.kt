package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.node.Ref
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.components.NockerlSubagentText.ERROR
import com.dizyx.nockerl.design.components.NockerlSubagentText.PROMPT
import com.dizyx.nockerl.design.components.NockerlSubagentText.RESULT
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/** What the card of a subagent says about it, apart from its texts. */
@Immutable
internal data class Subagent(
    val title: String,
    val type: String?,
    val model: String?,
    val place: String?,
    val placeDiffers: Boolean,
    val id: String?,
    val status: NockerlSubagentStatus,
    val word: String,
    val time: String?,
    val tokens: String?,
    val trimmed: String?,
    /** Why it goes on although somebody has stopped it. */
    val goesOn: String?,
) {
    /** All of it in one sentence. */
    val said: String
        get() =
            listOfNotNull(title, type, model, place, id?.let { "Subagent $it" }, tokens, word, time?.let(::spokenTime))
                .joinToString { AnnotatedString(it).asShown().said() }
}

/** A text, and how the app shows all of it. */
@Immutable
internal class Told(
    val text: CharSequence?,
    val whole: (@Composable () -> Unit)?,
)

internal fun told(
    text: CharSequence?,
    whole: (@Composable () -> Unit)?,
): Told? = if (text.isNullOrBlank() && whole == null) null else Told(text, whole)

internal class SubagentTexts(
    val prompt: Told?,
    val result: Told?,
    val error: Told?,
    val onCopy: ((NockerlSubagentText) -> Unit)?,
) {
    /** For a button that copies one of them, when the app can do that. */
    fun copies(what: NockerlSubagentText): (() -> Unit)? = onCopy?.let { { it(what) } }
}

internal class SubagentRows(
    val latest: (@Composable ColumnScope.() -> Unit)?,
    val steps: (@Composable ColumnScope.() -> Unit)?,
    val stepsLabel: String,
    val stepsFact: CharSequence?,
    val stepsActions: List<NockerlMessageAction>,
    val calls: (@Composable ColumnScope.() -> Unit)?,
    val callsActions: List<NockerlMessageAction>,
) {
    val canOpen: Boolean get() = steps != null || calls != null
}

/** The card of a subagent that stands alone: as large as the one of a tool, and one part below the other. */
@Composable
internal fun SubagentCard(
    subagent: Subagent,
    texts: SubagentTexts,
    rows: SubagentRows,
    stop: @Composable () -> Unit,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val said = remember(subagent) { subagent.said }
    val place = rememberKeepsItsPlace()
    CardGround(liftedCard(colors), modifier.asWideAsCard()) {
        InCard(place.modifier) {
            CardHead(
                behind = { CardSentence(said, isNews(subagent.status, subagent.status.isBroken, said)) },
                tile = { CardTile(RobotSign) },
                title = {
                    HeadTitle(subagent.title)
                    if (subagent.type != null) FactPill(subagent.type)
                    if (subagent.model != null) FactPill(subagent.model)
                    if (subagent.place != null) FactPill(subagent.place, subagent.placeDiffers)
                },
                second = { if (subagent.id != null) SubagentId(subagent.id) },
                end = {
                    FactRow {
                        SubagentFacts(subagent)
                        stop()
                    }
                },
                kind = HeadKind.TITLE,
            )
            GoesOn(subagent, place) { why -> Part(name = null) { why() } }
            if (texts.prompt != null) {
                Part(PROMPT.label, texts.copies(PROMPT)) {
                    ToldText(texts.prompt, PROMPT, subagent.title, colors.onCardMuted)
                }
            }
            if (rows.latest != null || rows.canOpen) StepsPart(rows)
            if (texts.result != null || subagent.trimmed != null) {
                // What is only a note about the result is not the result.
                Part(RESULT.label, texts.copies(RESULT).takeIf { texts.result != null }) {
                    if (texts.result != null) ToldText(texts.result, RESULT, subagent.title, colors.onCard)
                    if (subagent.trimmed != null) Trimmed(subagent.trimmed)
                }
            }
            if (texts.error != null) {
                Part(ERROR.label, texts.copies(ERROR)) {
                    ToldText(texts.error, ERROR, subagent.title, subagent.errorInk)
                }
            }
        }
    }
}

/** The card of a subagent in a group. Several of them stand below each other, so it is smaller. */
@Composable
internal fun SmallSubagentCard(
    subagent: Subagent,
    texts: SubagentTexts,
    rows: SubagentRows,
    stop: @Composable () -> Unit,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val said = remember(subagent) { subagent.said }
    val place = rememberKeepsItsPlace()
    CardGround(CardLook(colors.cardSurface2, colors.cardHairline), modifier.fillMaxWidth()) {
        InCard(
            modifier =
                place.modifier
                    .padding(horizontal = Space.space3)
                    .padding(top = Space.space2, bottom = if (rows.canOpen) Space.space05 else Space.space2),
        ) {
            Box {
                CardSentence(said, isNews(subagent.status, subagent.status.isBroken, said), Modifier.matchParentSize())
                Column(verticalArrangement = Arrangement.spacedBy(Space.space05)) {
                    FirstRow(
                        who = { Who(subagent) },
                        end = {
                            SubagentFacts(subagent)
                            stop()
                        },
                    )
                    HeadTitle(subagent.title, NockerlLabelWeight)
                }
            }
            val below = Modifier.padding(top = Space.space05)
            GoesOn(subagent, place) { why -> Box(modifier = below) { why() } }
            for ((told, what) in listOf(texts.result to RESULT, texts.error to ERROR)) {
                val ink = if (what == ERROR) subagent.errorInk else colors.onCardMuted
                if (told != null) ToldText(told, what, subagent.title, ink, below, isQuiet = true, texts.copies(what))
            }
            if (subagent.trimmed != null) Trimmed(subagent.trimmed)
            if (rows.latest != null) Column(modifier = below, content = rows.latest)
            if (rows.canOpen) Spacer(modifier = Modifier.height(5.dp))
            OpeningRows(rows, isFirst = false)
        }
    }
}

/**
 * Why it goes on although somebody has stopped it. The line unfolds below the title, and keeps its words while it folds up
 * again. A screen reader says it once, together with what it is about.
 *
 * @param place the one of the whole card.
 * @param around what stands around the line.
 */
@Composable
private fun GoesOn(
    subagent: Subagent,
    place: KeepsItsPlace,
    around: @Composable (why: @Composable () -> Unit) -> Unit,
) {
    val now = subagent.goesOn
    val last = remember { Ref<String>() }
    if (now != null) last.value = now
    val why = last.value.orEmpty()
    val said = listOf(subagent.title, why).joinToString(": ") { AnnotatedString(it).asShown().said() }
    val isNews = isNews(now, now != null, said)
    OpensBelow(isOpen = now != null, place) {
        around {
            val ink = LocalNockerlColors.current.run { softInk(statusError) }
            Row(
                modifier =
                    Modifier.clearAndSetSemantics {
                        contentDescription = said
                        if (isNews) liveRegion = LiveRegionMode.Polite
                    },
                horizontalArrangement = Arrangement.spacedBy(7.dp),
            ) {
                // It stands below the first letter of the title, in the middle of the first line.
                Box(modifier = Modifier.height(InCardStyle.lineInDp()), contentAlignment = Alignment.Center) {
                    Icon(CrossSign, contentDescription = null, Modifier.size(13.dp.grownWith(LETTERS)), tint = ink)
                }
                val text = remember(why) { AnnotatedString(why).asShown() }
                Text(text = text, color = ink, inlineContent = labelsIn(text))
            }
        }
    }
}

private val LETTERS = 12.sp

/** Nothing is broken when somebody has stopped it, so the words are gray then. */
private val Subagent.errorInk: Color
    @Composable get() =
        LocalNockerlColors.current.let { if (status.isBroken) it.softInk(it.statusError) else it.onCardMuted }

@Composable
private fun InCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    CompositionLocalProvider(LocalTextStyle provides InCardStyle, LocalInCard provides true) {
        Column(modifier = modifier.fillMaxWidth(), content = content)
    }
}

/** What a card or a group is about. It is a sentence, so it breaks when it has no room. */
@Composable
internal fun HeadTitle(
    title: String,
    weight: FontWeight = FontWeight.Normal,
) {
    val text = remember(title) { AnnotatedString(title).asShown() }
    Text(
        text = text,
        modifier = Modifier.clearAndSetSemantics {},
        style = MaterialTheme.typography.bodyMedium.withFullLines(),
        fontWeight = weight,
        color = LocalNockerlColors.current.onCard,
        inlineContent = labelsIn(text, MaterialTheme.typography.bodyMedium.fontSize),
    )
}

/** A short fact beside the title. It breaks, and is never cut off. It is gray, or cyan when it [standsOut]. */
@Composable
internal fun FactPill(
    fact: String,
    standsOut: Boolean = false,
) {
    val label = remember(fact) { AnnotatedString(fact).asShown().breakingBetweenWords() }
    CardPill(label, standsOut, maxLines = Int.MAX_VALUE)
}

/** A fact in the letters for code, in gray: "8.4k tok". */
@Composable
internal fun GrayFact(fact: String) {
    val text = remember(fact) { AnnotatedString(fact).asShown().breakingBetweenWords() }
    Text(
        text = text,
        modifier = Modifier.clearAndSetSemantics {},
        style = MaterialTheme.typography.bodySmall.nockerlMono(),
        color = LocalNockerlColors.current.onCardMuted,
        inlineContent = labelsIn(text),
    )
}

/** Facts beside each other. */
@Composable
internal fun FactRow(content: @Composable () -> Unit) = InRows(FactRows, content = content)

private val FactRows = RowsLayout(gap = Space.space2, betweenRows = Space.space1)
private val WhoRows = RowsLayout(gap = Space.space2, betweenRows = Space.space05)

@Composable
private fun SubagentFacts(subagent: Subagent) {
    val status = subagent.status
    if (subagent.tokens != null) GrayFact(subagent.tokens)
    Row(modifier = Modifier.clearAndSetSemantics {}) {
        SignChip(
            tone = status.tone(LocalNockerlColors.current),
            sign = status.sign,
            isGoingOn = status == NockerlSubagentStatus.RUNNING,
            word = subagent.word,
            time = subagent.time,
        )
    }
}

@Composable
private fun SubagentId(id: String) {
    val small = MaterialTheme.typography.bodySmall
    val text =
        remember(id, small) {
            buildAnnotatedString {
                withStyle(small.toSpanStyle()) { append("Subagent · ") }
                append(AnnotatedString(id).asShown())
            }
        }
    Text(
        text = text,
        modifier = Modifier.clearAndSetSemantics {},
        style = small.nockerlMono(),
        color = LocalNockerlColors.current.onCardMuted,
        inlineContent = labelsIn(text),
    )
}

@Composable
private fun Who(subagent: Subagent) =
    InRows(WhoRows) {
        val who = listOfNotNull(subagent.type, subagent.model).joinToString(" · ")
        if (who.isNotEmpty()) GrayFact(who)
        if (subagent.place != null) FactPill(subagent.place, subagent.placeDiffers)
    }

/** Who it is, and at the right how it is doing. Without room for both, the second goes below the first. */
@Composable
private fun FirstRow(
    who: @Composable () -> Unit,
    end: @Composable () -> Unit,
) {
    Layout(contents = listOf(who, { FactRow(end) }), modifier = Modifier.fillMaxWidth(), measurePolicy = FirstRowLayout)
}

private object FirstRowLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val who = parts.first().single().fit(width)
        val end = parts.last().single().fit(width)
        val least = 22.dp.roundToPx()
        val gap = Space.space2.roundToPx()
        val needed = who.width + gap + end.width
        if (width != Constraints.Infinity && needed > width) {
            who.at(0, 0)
            end.at(0, who.height + gap)
            return IntSize(width, who.height + gap + end.height)
        }
        val high = maxOf(least, who.height, end.height)
        val all = if (width == Constraints.Infinity) needed else width
        who.at(0, (high - who.height) / 2)
        end.at(all - end.width, (high - end.height) / 2)
        return IntSize(all, high)
    }
}

/**
 * A part of a card that stands alone, with a line above it and its [name].
 *
 * @param onCopy copies it. The button for that stands at the end of the row with the name, so no line of a text gets
 *   shorter.
 */
@Composable
private fun Part(
    name: String?,
    onCopy: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .line(colors.cardHairline, atTop = true)
                .padding(top = EDGE)
                .padding(start = Space.space3, top = Space.space2, end = Space.space3, bottom = 10.dp),
    ) {
        if (name != null) {
            // What a finger can hit of the button reaches over the words below.
            Row(modifier = Modifier.zIndex(1f).padding(bottom = Space.space05)) {
                Text(name, Modifier.weight(1f), fontWeight = NockerlLabelWeight, color = colors.onCardMuted)
                if (onCopy != null) CopyInRow(name, line = InCardStyle.lineInDp(), onCopy = onCopy)
            }
        }
        content()
    }
}

@Composable
private fun StepsPart(rows: SubagentRows) {
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .line(LocalNockerlColors.current.cardHairline, atTop = true)
                .padding(start = Space.space3, end = Space.space3),
    ) {
        if (rows.latest != null) {
            Column(modifier = Modifier.padding(top = EDGE + 6.dp, bottom = 6.dp), content = rows.latest)
        }
        OpeningRows(rows, isFirst = rows.latest == null)
    }
}

@Composable
private fun OpeningRows(
    rows: SubagentRows,
    isFirst: Boolean,
) {
    if (rows.steps != null) {
        OpeningRow(RobotSign, rows.stepsLabel, rows.stepsFact, hasLine = !isFirst, rows.stepsActions, rows.steps)
    }
    if (rows.calls != null) {
        val hasLine = !isFirst || rows.steps != null
        OpeningRow(ChipSign, "Model calls", fact = null, hasLine, rows.callsActions, rows.calls)
    }
}

/**
 * A prompt, a result or an error: its first two lines, and a button for all of it.
 *
 * @param isQuiet whether the text itself is that button, as in the small card.
 * @param onCopy copies it, with a button in its corner while it is open.
 */
@Composable
private fun ToldText(
    told: Told,
    what: NockerlSubagentText,
    about: String,
    color: Color,
    modifier: Modifier = Modifier,
    isQuiet: Boolean = false,
    onCopy: (() -> Unit)? = null,
) {
    CompositionLocalProvider(LocalContentColor provides color) {
        if (told.text.isNullOrBlank()) {
            Column(modifier = modifier) { told.whole?.invoke() }
        } else {
            CutText(
                text = remember(told.text) { told.text.annotated().asShown() },
                lines = 2,
                about = about,
                style = LocalTextStyle.current,
                color = color,
                modifier = modifier,
                more = "Show the whole ${what.label.lowercase()}",
                isQuiet = isQuiet,
                whole = told.whole,
                corner = onCopy?.let { { CopyInRow(what.label, line = InCardStyle.lineInDp(), onCopy = it) } },
            )
        }
    }
}

/** Says that not all of its output is here. */
@Composable
private fun Trimmed(words: String) =
    NockerlSubagentStep(NockerlSubagentStepKind.STATE, text = words, icon = ScissorsSign)
