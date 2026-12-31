package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono

/** What a tool is for. It decides the color of the tile on a [NockerlToolCard]. */
@Deprecated("The tile of every tool is gray, so nothing depends on it any more. It goes with 3.0.")
enum class NockerlToolFamily {
    /** Files and commands: "Bash", "Read", "Grep". */
    SHELL_FS,

    /** Only for subagents. */
    AGENT,

    /** What happens later: a reminder, a schedule. */
    SCHEDULING,

    /** Plans and lists of tasks. */
    PLANNING,

    /** What comes from outside, like a page from the web. */
    EXTERNAL,

    /** Everything else, like a skill. */
    DEFAULT,
}

/** How a call of a tool is doing. */
enum class NockerlToolStatus(
    /** The word for it. For [DONE] and [UNKNOWN], only a screen reader says it, because the sign is enough. */
    val label: String,
) {
    /** It is not its turn yet. */
    WAITING("Waiting"),

    /** It is going on right now. */
    RUNNING("Running"),

    /** It worked. */
    DONE("Done"),

    /** It did not work. */
    FAILED("Failed"),

    /** Somebody stopped it. */
    STOPPED("Stopped"),

    /** It goes on when somebody has said yes. */
    NEEDS_ANSWER("Needs your answer"),

    /** Somebody said no. */
    DENIED("Denied"),

    /** Its result was never written down. It has no sign. */
    UNKNOWN("Result not known"),
    ;

    internal val word: String? get() = if (this == DONE || this == UNKNOWN) null else label

    internal val isWorthHearing: Boolean get() = this == FAILED || this == NEEDS_ANSWER

    /** Its sign is enough where there is little room. */
    internal val signSaysIt: Boolean get() = this == RUNNING || this == FAILED

    /** `null` for the one that has a ring, because it is going on, and for the one without any sign. */
    internal val sign: ImageVector?
        get() =
            when (this) {
                WAITING -> ClockSign
                DONE -> CheckSign
                FAILED -> CrossSign
                STOPPED -> SquareSign
                NEEDS_ANSWER -> HandSign
                DENIED -> BanSign
                RUNNING, UNKNOWN -> null
            }

    internal fun tone(colors: NockerlColors): Color =
        when (this) {
            RUNNING -> colors.accentPrimary
            FAILED -> colors.statusError
            NEEDS_ANSWER -> colors.statusWarning
            WAITING, DONE, STOPPED, DENIED, UNKNOWN -> colors.onCardMuted
        }
}

/** The second line of a [NockerlToolCard]: words, a command, or a link. */
@Immutable
data class NockerlToolSecondLine(
    val text: String,
    /** In the letters for code, for a command. */
    val mono: Boolean = false,
    /** Makes it a link. */
    val url: String? = null,
    /**
     * What its copy button copies. That stands in the open card, when the row has no room for all of it. Without this, it
     * copies the [url], or the [text].
     */
    val copyText: String? = null,
)

/**
 * **One call of a tool:** which one it is, what it does, and how it is doing.
 *
 * **Whatever is cut off opens in full with a tap,** also while the tool waits, runs or needs an answer. So the
 * card has an arrow when something is inside, or when its row has no room for all of its words. It finds that out by
 * itself, and again when its width changes. Without an arrow, nothing is hidden and a tap does nothing.
 *
 * In a [NockerlMessage] it is as wide as the message, and alone `NockerlSize.chatToolCardMax` at most.
 *
 * When [status] changes to [NockerlToolStatus.FAILED] or [NockerlToolStatus.NEEDS_ANSWER], a screen reader says so
 * once.
 *
 * @param name the name of the tool: "Bash".
 * @param icon the sign in the tile.
 * @param modifier outer modifier.
 * @param line what it does, behind the name: the command, or the file. Of several lines, the row shows the first, and
 *   all of them stand inside.
 * @param family outdated: the tile of every tool is gray, so this changes nothing any more.
 * @param labels short facts beside the name: "in 10 min".
 * @param secondLine stands below the name.
 * @param status how the call is doing, as a sign, a word and a color. On a card that is narrower than 480, "Running" and
 *   "Failed" leave their room to the command when there is a [time], and a screen reader hears them in every width.
 * @param statusText another word than ours for the status.
 * @param time how long it took, ready to read: "2m 5s".
 * @param fullText what stands behind [line] in full, also with many lines: the whole command. It has a copy button.
 * @param fullTextLabel what the [fullText] is. Without it, it says "Command".
 * @param expanded whether the card is open, when the app keeps track of it.
 * @param defaultExpanded whether the card is open in the beginning.
 * @param onExpandedChange called when somebody opens or closes the card.
 * @param content what is inside: values, output, a text. It only exists while the card is open. Without anything to
 *   show, pass `null`, so that there is no arrow.
 */
@Suppress("DEPRECATION") // the family
@Composable
fun NockerlToolCard(
    name: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    line: String? = null,
    family: NockerlToolFamily = NockerlToolFamily.DEFAULT,
    labels: List<String> = emptyList(),
    secondLine: NockerlToolSecondLine? = null,
    status: NockerlToolStatus = NockerlToolStatus.UNKNOWN,
    statusText: String? = null,
    time: String? = null,
    fullText: String? = null,
    fullTextLabel: String? = null,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val words = remember(name, line, labels, secondLine) { cardWords(name, line, labels, secondLine?.text) }
    val noRoom = rememberSaveable(stateSaver = CardCut.Kept) { mutableStateOf(CardCut()) }
    val all = fullText?.takeUnless { it.isBlank() }
    // A full text that only says the line again is nothing to see, as long as the whole line is there.
    val hasMore = content != null || all != null && all != line
    val canOpen = { hasMore || noRoom.value.of(words).isSomething }

    val word = statusText ?: status.word
    val said =
        remember(words, secondLine?.url, word, status, time) {
            val second = words.second?.shown.takeIf { secondLine?.url == null }
            val row = listOf(words.name, words.line?.shown) + words.labels + second
            (row.map { it?.said() } + (word ?: status.label) + time?.let(::spokenTime))
                .filterNot { it.isNullOrBlank() }
                .joinToString()
        }
    val isNews = isNews(status, status.isWorthHearing, said)
    CardFrame(
        look = liftedCard(colors),
        canOpen = canOpen,
        expanded = expanded,
        defaultExpanded = defaultExpanded,
        onExpandedChange = onExpandedChange,
        modifier = modifier,
        head = { isOpen, onToggle ->
            CardHead(
                behind = { CardButton(said, isNews, isOpen, canOpen(), onToggle) },
                tile = { CardTile(icon) },
                title = {
                    NameAndLine(words, noRoom)
                    for ((place, label) in words.labels.withIndex()) CardLabel(label, place, noRoom)
                },
                second = { if (secondLine != null) SecondLine(words, secondLine, noRoom) },
                end = { ToolEnd(status, word, time, isOpen, canOpen) },
                endOfNarrow =
                    if (time != null && statusText == null && status.signSaysIt) {
                        { ToolEnd(status, word = null, time, isOpen, canOpen) }
                    } else {
                        null
                    },
            )
        },
    ) {
        val cut = noRoom.value.of(words)
        val full = all ?: line.takeIf { cut.line }
        // The box of a line that was cut off has the name of the tool. What a shell was given is a command there as well.
        val boxName = fullTextLabel ?: if (all != null) COMMAND else name
        val language = "command".takeIf { boxName == name && codeRulesFor(null, name) == "bash" }
        if (cut.name && (full == null || boxName != name)) InFull(name, isCode = true)
        if (full != null) NockerlCodeBlock(full, filename = boxName, language = language, wrap = true)
        for ((place, label) in labels.withIndex()) if (place in cut.labels) InFull(label)
        if (secondLine != null && cut.second) {
            if (secondLine.mono && secondLine.url == null) {
                NockerlCodeBlock(
                    code = secondLine.text,
                    filename = COMMAND,
                    copyText = secondLine.copyText,
                    wrap = true,
                )
            } else {
                SecondInFull(secondLine)
            }
        }
        // A box right below that has a sign of its own.
        val hasOneAbove = LocalOthersAreNear.current || secondLine != null && cut.second
        CompositionLocalProvider(LocalOthersAreNear provides hasOneAbove) { content?.invoke(this) }
    }
}

/** A second line that has no room in the row, and the sign that copies it, below the ones of the boxes. */
@Composable
private fun SecondInFull(line: NockerlToolSecondLine) {
    val words = remember(line.text) { AnnotatedString(line.text).withLabels() }
    Row(horizontalArrangement = Arrangement.spacedBy(Space.space2)) {
        Box(Modifier.weight(1f)) {
            // Whoever lets go of an address opens it.
            CompositionLocalProvider(LocalCanBeMarked provides (line.url == null)) {
                WordsToMark { SecondWords(words, line) }
            }
        }
        CompositionLocalProvider(LocalOthersAreNear provides true) {
            CopySign(
                text = { line.copyText ?: line.url ?: line.text },
                name = if (line.url == null) "Copy these words" else "Copy the address",
                color = LocalNockerlColors.current.onCardMuted,
                sign = 16.dp.grownWith(LETTERS),
                size = 28.dp.grownWith(LETTERS),
                // A box has an edge of 1, and 12 between that and its sign.
                modifier = Modifier.padding(end = Space.space3 + 1.dp),
            )
        }
    }
}

private val LETTERS = 12.sp

private const val COMMAND = "Command"

/** How the call is doing, and the arrow. */
@Composable
private fun ToolEnd(
    status: NockerlToolStatus,
    word: String?,
    time: String?,
    isOpen: Boolean,
    canOpen: () -> Boolean,
) = CardEnd(isOpen, canOpen) {
    if (status != NockerlToolStatus.UNKNOWN || word != null || time != null) {
        val tone = status.tone(LocalNockerlColors.current)
        SignChip(tone, status.sign, status == NockerlToolStatus.RUNNING, word, time)
    }
}

/** Words that have no room in the row. */
@Composable
private fun InFull(
    words: String,
    isCode: Boolean = false,
) {
    val text = remember(words) { AnnotatedString(words).withLabels() }
    WordsToMark {
        Text(
            text = text,
            modifier = Modifier.sayingLabels(text),
            style = if (isCode) MaterialTheme.typography.bodySmall.nockerlMono() else LocalTextStyle.current,
            inlineContent = labelsIn(text),
        )
    }
}

/** A short time as somebody says it: "2m 5s" is "2 minutes 5 seconds". A screen reader would spell the letters. */
internal fun spokenTime(time: String): String =
    TIME.replace(time) { found ->
        val (count, unit) = found.destructured
        val word = UNITS.getValue(unit)
        if (count == "1") "1 $word" else "$count ${word}s"
    }

private val TIME = Regex("""(\d+(?:[.,]\d+)?)\s?(ms|s|m|h)\b""")
private val UNITS = mapOf("ms" to "millisecond", "s" to "second", "m" to "minute", "h" to "hour")
