package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredHeightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.text
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import java.util.Locale

/** What stands above the code. */
@Immutable
internal class CodeHead(
    val filename: String?,
    language: String?,
    val size: NockerlCodeBlockSize,
    val tone: NockerlCodeBlockTone = NockerlCodeBlockTone.NEUTRAL,
    /** Whether there is always something to say, also without a name. */
    private val hasFacts: Boolean = false,
    /** For a slim box that stands close to another one: a little more room between its lines. */
    private val isAiry: Boolean = false,
    /** For a whole file: what stands above it has its name already, and its letters are larger. */
    private val isPage: Boolean = size == NockerlCodeBlockSize.PAGE,
) {
    /** A command is no language. Only its colors go by it, and nothing here says it. */
    private val language: String? = language?.let(::nockerlLanguageLabel)?.takeIf { it != "command" }

    /** At the start of the head: the name of the code, or its language when it has none. */
    val title: String? = filename?.takeIf { it.isNotEmpty() } ?: this.language

    /** The language in a small label at the end, beside a name. */
    val badge: String? = this.language.takeIf { !filename.isNullOrEmpty() }
    val isSlim: Boolean get() = size == NockerlCodeBlockSize.SLIM
    val isEmpty: Boolean = isPage || !hasFacts && title == null
    val hasBar: Boolean get() = !isEmpty && !isSlim
    val isError: Boolean get() = tone == NockerlCodeBlockTone.ERROR

    /** Before the title: what language it is, or that something went wrong. */
    val sign: ImageVector?
        get() =
            when {
                title == null -> null
                isError -> CrossInCircleSign
                isSlim -> null
                else -> languageSign(language, filename.orEmpty())
            }

    /** Free at the left and at the right of the code. */
    val side: Dp get() = if (isSlim) 10.dp else Space.space3

    /** Free above the code, and below it. */
    val aboveCode: Dp
        get() =
            when {
                !isSlim || isEmpty -> Space.space2
                isAiry -> 1.dp
                else -> Space.space05
            }
    val belowCode: Dp get() = if (isAiry) 7.dp else Space.space2

    /** Free above the name in a slim box. */
    val aboveName: Dp get() = if (isAiry) 5.dp else Space.space1

    /** From the upper edge of the box to its name. */
    val topOfName: Dp get() = EDGE + if (isSlim) aboveName else BAR

    /** What lies behind the name. */
    val ground: Color
        @Composable get() = LocalNockerlColors.current.run { if (isSlim) canvasAlt else cardSurface3 }

    /** One line of the code. */
    val line: TextUnit
        get() =
            when {
                isPage -> 22.sp
                !isSlim -> 20.sp
                isAiry -> 17.sp
                else -> 16.sp
            }

    /** The letters of the code. */
    val letters: TextStyle
        @Composable get() = MaterialTheme.typography.run { if (isPage) bodyMedium else bodySmall }

    /** Free at the end of a line: room for the copy button, when that stands in the corner. */
    val end: Dp get() = if (isEmpty) Space.space10 else side

    /** Free above and below the words of "Show all". */
    val besideShowAll: Dp get() = if (isSlim) Space.space1 else BAR

    /** In a card, what stands above the code is quiet. */
    val color: Color
        @Composable get() = LocalNockerlColors.current.run { if (isSlim) onCardMuted else onCard }

    /** The title of something that went wrong is red, mixed with the color of the words. */
    val titleColor: Color
        @Composable get() =
            LocalNockerlColors.current.let {
                if (isError) it.onCardError.copy(alpha = 0.78f).compositeOver(it.onCard) else color
            }

    /** What a screen reader calls the box. Red is no word. */
    val label: String
        get() {
            val name = if (filename.isNullOrEmpty()) "Code" else AnnotatedString(filename).withLabels().said()
            return if (isError) "$name, error" else name
        }

    override fun equals(other: Any?): Boolean =
        this === other ||
            (
                other is CodeHead &&
                    filename == other.filename &&
                    language == other.language &&
                    size == other.size &&
                    tone == other.tone &&
                    hasFacts == other.hasFacts &&
                    isAiry == other.isAiry &&
                    isPage == other.isPage
            )

    override fun hashCode(): Int {
        var result = filename?.hashCode() ?: 0
        result = 31 * result + (language?.hashCode() ?: 0)
        result = 31 * result + size.hashCode()
        result = 31 * result + tone.hashCode()
        result = 31 * result + hasFacts.hashCode()
        result = 31 * result + isAiry.hashCode()
        result = 31 * result + isPage.hashCode()
        return result
    }
}

/** A box with code, its name and the copy button. */
@Composable
internal fun CodeBox(
    head: CodeHead,
    code: CodeLines,
    firstNumber: Int?,
    marked: Set<Int>,
    wrap: Boolean,
    maxLines: Int,
    expanded: Boolean?,
    onExpandedChange: ((Boolean) -> Unit)?,
    copyText: () -> String,
    modifier: Modifier,
) {
    val place = rememberKeepsItsPlace()
    var isOpenHere by rememberSaveable { mutableStateOf(false) }
    val isOpen = expanded ?: isOpenHere
    val unfolding = rememberUnfolding(isOpen, place)
    val size = rememberCodeSize(head, code, firstNumber, maxLines)
    CodeFrame(head, place, copyText, modifier) { inner ->
        val body: @Composable (Int?) -> Unit = { width ->
            Body(head, size, width, firstNumber, marked, isOpen, unfolding, inner) {
                isOpenHere = !isOpen
                onExpandedChange?.invoke(!isOpen)
            }
        }
        if (wrap) {
            BoxWithConstraints(AnswersEarly(size, unfolding)) { body(constraints.maxWidth) }
        } else {
            body(null)
        }
    }
}

/**
 * The frame around the code: its ground, its edge, the bar at the top, and the copy button.
 *
 * @param name what stands at the left of the bar, in the letters of the bar.
 * @param facts more to say about it, in front of the copy button.
 * @param body the code. It gets how round the corners are inside of the edge.
 */
@Composable
internal fun CodeFrame(
    head: CodeHead,
    place: KeepsItsPlace,
    copyText: () -> String,
    modifier: Modifier,
    name: @Composable (Modifier, TextStyle) -> Unit = { place, style -> CodeTitle(head, place, style) },
    facts: (@Composable () -> Unit)? = null,
    body: @Composable (radius: Dp) -> Unit,
) {
    val colors = LocalNockerlColors.current
    val radius = if (head.isSlim) Space.space2 else Radius.panel
    val red = if (head.isError) 0.45f else 0f
    val edge = colors.statusError.copy(alpha = red).compositeOver(colors.cardHairline)
    val shape = RoundedCornerShape(radius)
    Box(
        modifier =
            modifier
                .fillMaxWidth()
                .then(place.modifier)
                .semantics { isTraversalGroup = true }
                // Nothing here may cut anything off, because what a finger can hit is larger than the box.
                .background(colors.canvasAlt, shape)
                // The bar at the top covers the shade of a sunken box.
                .then(if (head.hasBar) Modifier else Modifier.shadeAtTop(colors.shadowTint, shape))
                .border(width = EDGE, color = edge, shape = shape),
    ) {
        // Without a name in front of the code, nobody else says that it went wrong.
        if (head.isError && head.isEmpty) Box(Modifier.size(FINGER).semantics { contentDescription = head.label })
        Column(modifier = Modifier.padding(EDGE)) {
            val inner = radius - EDGE
            OnSolid {
                if (!head.isEmpty) Head(head, name, inner, facts, copyText)
                body(inner)
            }
        }
        if (head.isEmpty) Corner(head, copyText, Modifier.align(Alignment.TopEnd))
    }
}

/** The code, and "Show all" below it. With a [width], in pixels, long lines break there. */
@Composable
private fun Body(
    head: CodeHead,
    size: CodeSize,
    width: Int?,
    firstNumber: Int?,
    marked: Set<Int>,
    isOpen: Boolean,
    unfolding: Unfolding,
    radius: Dp,
    onToggle: () -> Unit,
) {
    val rows = size.rows(width)
    val isCut = size.isCut(rows)
    val isThere = isOpen || unfolding.isSeen
    val rest = (rows.size - size.shown(rows, isOpen = false)) * size.letters.height
    val free = with(LocalDensity.current) { head.belowCode.roundToPx() }
    val folds = if (isThere) unfolding.fold(rest, free) else Modifier
    val view =
        CodeView(
            code = size.code,
            rows = rows,
            count = size.shown(rows, isThere),
            letters = size.letters,
            firstNumber = firstNumber ?: 1,
            numbers = size.numbers,
            marked = remember(rows, marked) { if (marked.isEmpty()) emptyList() else rows.partsOf(marked) },
            wrap = width != null,
        )
    val above = if (head.isEmpty) radius else 0.dp
    val below = if (isCut) 0.dp else radius
    Column {
        CodeArea(
            view = view,
            label = head.label,
            shape = RoundedCornerShape(above, above, below, below),
            top = head.aboveCode,
            bottom = head.belowCode,
            side = head.side,
            end = head.end,
            modifier = folds.semantics { group(AFTER_COPY) },
        )
        if (isCut) {
            // A few lines can break into many rows. Then there is nothing to count.
            val lines = size.code.size
            val all = if (lines > size.most) "Show all %,d lines".format(Locale.US, lines) else "Show all"
            ShowAll(
                text = if (isOpen) "Show less" else all,
                isOpen = isOpen,
                head = head,
                shape = RoundedCornerShape(bottomStart = radius, bottomEnd = radius),
                onClick = onToggle,
            )
        }
    }
}

/** The name, the language and the copy button. In a card there is no bar, and all of it is gray. */
@Composable
private fun Head(
    head: CodeHead,
    name: @Composable (Modifier, TextStyle) -> Unit,
    radius: Dp,
    facts: (@Composable () -> Unit)?,
    copyText: () -> String,
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall.copy(lineHeight = 20.sp)
    val style = if (head.isSlim) small.withFullLines() else small.nockerlMono()
    val bar =
        Modifier
            .background(head.ground, RoundedCornerShape(topStart = radius, topEnd = radius))
            .line(colors.cardHairline, atTop = false)
            .padding(horizontal = Space.space3, vertical = BAR)
            .padding(bottom = EDGE)
    Box(
        modifier =
            Modifier
                .fillMaxWidth()
                // What a finger can hit reaches over the code below.
                .zIndex(1f)
                .then(if (head.isSlim) Modifier.padding(start = 10.dp, top = head.aboveName, end = 10.dp) else bar),
    ) {
        val line = Modifier.height(style.lineInDp())
        val inLine = @Composable { what: @Composable () -> Unit ->
            Box(line, contentAlignment = Alignment.Center) { what() }
        }
        val copy = @Composable { inLine { CopyCode(head, copyText) } }
        // With very little room, or very large letters, the sign alone says which language it is.
        if (facts == null) {
            NameAndBadge(
                name = { Signed(head, style) { name(Modifier, style) } },
                badge = { if (head.badge != null) inLine { NockerlLanguageBadge(head.badge) } },
                copy = copy,
                canDoWithout = head.sign != null,
            )
        } else {
            NameAndFacts(
                name = { Signed(head, style) { name(Modifier, style) } },
                badge = { if (head.badge != null) NockerlLanguageBadge(head.badge) },
                facts = facts,
                copy = copy,
                canDoWithout = head.sign != null,
            )
        }
    }
}

/** What stands at the start of the head, and its sign. When it breaks, the sign stays beside its first line. */
@Composable
private fun Signed(
    head: CodeHead,
    style: TextStyle,
    title: @Composable () -> Unit,
) {
    val sign = head.sign ?: return title()
    Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
        Box(modifier = Modifier.height(style.lineInDp()), contentAlignment = Alignment.Center) {
            Icon(
                imageVector = sign,
                contentDescription = null,
                modifier = Modifier.size((if (head.isError) 14.dp else 15.dp).grownWith(LETTERS)),
                tint = if (head.isError) head.titleColor else LocalNockerlColors.current.onCardMuted,
            )
        }
        title()
    }
}

/** The title as it is: a name, or a language. */
@Composable
internal fun CodeTitle(
    head: CodeHead,
    modifier: Modifier,
    style: TextStyle,
) {
    val name = remember(head.title) { AnnotatedString(head.title.orEmpty()).withLabels() }
    var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
    Text(
        text = name,
        modifier =
            modifier.saysItsLines(style.lineInDp()) { layout?.let(::TextLines) }.then(
                if (head.isError) Modifier.saying("${name.said()}, error") else Modifier.sayingLabels(name),
            ),
        style = style,
        color = head.titleColor,
        inlineContent = labelsIn(name),
        onTextLayout = { layout = it },
    )
}

/** Without a bar, the copy button stands beside the first line and hides what runs below it. */
@Composable
internal fun Corner(
    head: CodeHead,
    copyText: () -> String,
    modifier: Modifier,
    hasGround: Boolean = true,
) {
    val size = copySize(head).grownWith(LETTERS)
    val ground =
        if (hasGround) {
            Modifier
                .padding(top = EDGE + Space.space1, end = EDGE + 6.dp)
                .background(LocalNockerlColors.current.canvasAlt, RoundedCornerShape(Radius.small))
        } else {
            Modifier.padding(end = 6.dp)
        }
    Box(modifier = modifier.then(ground).size(size), contentAlignment = Alignment.Center) { CopyCode(head, copyText) }
}

private fun copySize(head: CodeHead): Dp = if (head.isSlim) 24.dp else 28.dp

@Composable
private fun CopyCode(
    head: CodeHead,
    copyText: () -> String,
) = CopySign(
    text = copyText,
    name = "Copy code",
    color = head.color,
    sign = (if (head.isSlim) 14.dp else 16.dp).grownWith(LETTERS),
    size = copySize(head).grownWith(LETTERS),
    modifier = Modifier.semantics { group(COPY) },
)

/** The last row of the box: a button as wide as it. */
@Composable
internal fun ShowAll(
    text: String,
    isOpen: Boolean,
    head: CodeHead,
    shape: Shape,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val turn =
        animateFloatAsState(
            targetValue = if (isOpen) 180f else 0f,
            animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
            label = "nockerlCodeBlockChevron",
        )
    Box {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .line(colors.cardHairline, atTop = true)
                    .indication(touches, LocalIndication.current)
                    .padding(top = EDGE)
                    .padding(horizontal = head.side, vertical = head.besideShowAll)
                    .clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(BAR),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = text,
                style = showAllStyle(),
                color = colors.onCard,
            )
            Icon(
                imageVector = ChevronSign,
                contentDescription = null,
                modifier = Modifier.size(14.dp.grownWith(LETTERS)).graphicsLayer { rotationZ = turn.value },
                tint = colors.onCardMuted,
            )
        }
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .requiredHeightIn(min = FINGER)
                    .semantics {
                        group(LAST)
                        this.text = AnnotatedString(text)
                        stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    }.clickable(interactionSource = touches, indication = null, role = Role.Button, onClick = onClick),
        )
    }
}

@Composable
internal fun showAllStyle(): TextStyle =
    MaterialTheme.typography.bodySmall
        .copy(lineHeight = 20.sp)
        .withFullLines()

/** The same shade as in a well: it falls from the upper edge into the box. */
private fun Modifier.shadeAtTop(
    tint: Color,
    shape: Shape,
): Modifier =
    drawBehind {
        val shade = Brush.verticalGradient(listOf(tint.copy(alpha = 0.45f), Color.Transparent), endY = 2.dp.toPx())
        drawOutline(shape.createOutline(size, layoutDirection, this), shade)
    }

/** A thin line at the upper or the lower edge. */
internal fun Modifier.line(
    color: Color,
    atTop: Boolean,
): Modifier =
    drawBehind {
        val high = EDGE.toPx()
        drawRect(color, topLeft = Offset(0f, if (atTop) 0f else size.height - high), size = Size(size.width, high))
    }

/** A screen reader says these words, and not the ones that can be seen. */
private fun Modifier.saying(words: String): Modifier = clearAndSetSemantics { text = AnnotatedString(words) }

internal fun SemanticsPropertyReceiver.group(index: Float) {
    isTraversalGroup = true
    traversalIndex = index
}

internal val EDGE = 1.dp

/** Free above and below the words in the bars at the top and at the bottom. */
private val BAR = 6.dp

private val LETTERS = 12.sp

/** What a finger needs, in both directions. */
private val FINGER = 48.dp

/** The order for a screen reader: the name, copy, the code, "Show all". */
private const val COPY = 1f
internal const val AFTER_COPY = 2f
private const val LAST = 3f
