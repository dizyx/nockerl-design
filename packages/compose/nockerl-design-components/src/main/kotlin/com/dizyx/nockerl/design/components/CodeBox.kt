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
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.layout.layout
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
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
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
    val tone: NockerlCodeBlockTone,
) {
    val language: String? = language?.let(::nockerlLanguageLabel)
    val isSlim: Boolean get() = size == NockerlCodeBlockSize.SLIM
    val isEmpty: Boolean get() = filename.isNullOrEmpty() && language == null
    val hasBar: Boolean get() = !isEmpty && !isSlim
    val isError: Boolean get() = tone == NockerlCodeBlockTone.ERROR

    /** In a card, what stands above the code is quiet. */
    val color: Color
        @Composable get() = LocalNockerlColors.current.run { if (isSlim) onCardMuted else onCard }

    /** What a screen reader calls the box. Red is no word. */
    val label: String
        get() {
            val name = if (filename.isNullOrEmpty()) "Code" else filename
            return if (isError) "$name, error" else name
        }
}

/** The frame around the code: its ground, its edge, the bar at the top, and the copy button. */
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
    val colors = LocalNockerlColors.current
    val radius = if (head.isSlim) Space.space2 else Radius.panel
    val red = if (head.isError) 0.45f else 0f
    val edge = colors.statusError.copy(alpha = red).compositeOver(colors.cardHairline)
    val shape = RoundedCornerShape(radius)
    val place = rememberKeepsItsPlace()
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
            if (!head.isEmpty) Head(head, inner, copyText)
            val body: @Composable (Float?) -> Unit = { room ->
                Body(head, code, firstNumber, marked, room, maxLines, expanded, onExpandedChange, inner, place)
            }
            if (wrap) BoxWithConstraints { body(constraints.maxWidth.toFloat()) } else body(null)
        }
        if (head.isEmpty) Corner(head, copyText, Modifier.align(Alignment.TopEnd))
    }
}

/** The code, and "Show all" below it. With a [room], in pixels, long lines break there. */
@Composable
private fun Body(
    head: CodeHead,
    code: CodeLines,
    firstNumber: Int?,
    marked: Set<Int>,
    room: Float?,
    maxLines: Int,
    expanded: Boolean?,
    onExpandedChange: ((Boolean) -> Unit)?,
    radius: Dp,
    place: KeepsItsPlace,
) {
    val type = MaterialTheme.typography.bodySmall
    val line = if (head.isSlim) 16.sp else 20.sp
    val letters = rememberCodeLetters(remember(type, line) { type.copy(lineHeight = line).nockerlMono() })
    val side = if (head.isSlim) 10.dp else Space.space3
    // Room for the copy button, so that the end of a line is not below it.
    val end = if (head.isEmpty) Space.space10 else side

    var isOpenHere by rememberSaveable { mutableStateOf(false) }
    val isOpen = expanded ?: isOpenHere
    val numbers = if (firstNumber == null) 0.dp else numbersWidth(last = firstNumber + code.size - 1, letters)
    val start = if (firstNumber == null) side else numbers + Space.space2
    val inRow = room?.let { with(LocalDensity.current) { (it - start.toPx() - end.toPx()) / letters.width }.toInt() }
    val rows = remember(code, inRow) { rowsOf(code, inRow, ::columnsOf) }
    val most = maxLines.coerceAtLeast(1)
    val isCut = rows.size > most
    val view =
        CodeView(
            code = code,
            rows = rows,
            count = if (isCut && !isOpen) most else rows.size,
            letters = letters,
            firstNumber = firstNumber ?: 1,
            numbers = numbers,
            marked = remember(rows, marked) { if (marked.isEmpty()) emptyList() else rows.partsOf(marked) },
            wrap = room != null,
        )
    val above = if (head.isEmpty) radius else 0.dp
    val below = if (isCut) 0.dp else radius
    Column {
        CodeArea(
            view = view,
            label = head.label,
            shape = RoundedCornerShape(above, above, below, below),
            top = if (head.isSlim && !head.isEmpty) Space.space05 else Space.space2,
            side = side,
            end = end,
            modifier = Modifier.semantics { group(AFTER_COPY) },
        )
        if (isCut) {
            // A few lines can break into many rows. Then there is nothing to count.
            val all = if (code.size > most) "Show all %,d lines".format(Locale.US, code.size) else "Show all"
            ShowAll(
                text = if (isOpen) "Show less" else all,
                isOpen = isOpen,
                isSlim = head.isSlim,
                side = side,
                shape = RoundedCornerShape(bottomStart = radius, bottomEnd = radius),
            ) {
                if (isOpen) place.willClose(less = (rows.size - most) * letters.height) else place.willOpen()
                isOpenHere = !isOpen
                onExpandedChange?.invoke(!isOpen)
            }
        }
    }
}

/** The name, the language and the copy button. In a card there is no bar, and all of it is gray. */
@Composable
private fun Head(
    head: CodeHead,
    radius: Dp,
    copyText: () -> String,
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall.copy(lineHeight = 20.sp)
    val style = if (head.isSlim) small.withFullLines() else small.nockerlMono()
    val bar =
        Modifier
            .background(colors.cardSurface3, RoundedCornerShape(topStart = radius, topEnd = radius))
            .line(colors.cardHairline, atTop = false)
            .padding(horizontal = Space.space3, vertical = BAR)
            .padding(bottom = EDGE)
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                // What a finger can hit reaches over the code below.
                .zIndex(1f)
                .then(if (head.isSlim) Modifier.padding(start = 10.dp, top = Space.space1, end = 10.dp) else bar),
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
    ) {
        Text(
            text = head.filename.orEmpty(),
            modifier = Modifier.weight(1f).then(if (head.isError) Modifier.saying(head.label) else Modifier),
            style = style,
            color = head.color,
        )
        Row(
            modifier = Modifier.height(style.lineInDp()),
            horizontalArrangement = Arrangement.spacedBy(Space.space2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (head.language != null) NockerlLanguageBadge(head.language)
            CopyCode(head, copyText)
        }
    }
}

/** Without a bar, the copy button stands beside the first line and hides what runs below it. */
@Composable
private fun Corner(
    head: CodeHead,
    copyText: () -> String,
    modifier: Modifier,
) {
    val size = copySize(head).grownWith(LETTERS)
    Box(
        modifier =
            modifier
                .padding(top = EDGE + Space.space1, end = EDGE + 6.dp)
                .size(size)
                .background(LocalNockerlColors.current.canvasAlt, RoundedCornerShape(Space.space2)),
        contentAlignment = Alignment.Center,
    ) { CopyCode(head, copyText) }
}

private fun copySize(head: CodeHead): Dp = if (head.isSlim) 24.dp else 28.dp

/** It takes only the room of its sign. What a finger can hit is larger. */
@Composable
private fun CopyCode(
    head: CodeHead,
    copyText: () -> String,
) {
    val sign = (if (head.isSlim) 14.dp else 16.dp).grownWith(LETTERS)
    Box(modifier = Modifier.semantics { group(COPY) }.roomFor(sign)) {
        CopyTextButton(
            text = copyText,
            name = "Copy code",
            color = head.color,
            size = copySize(head).grownWith(LETTERS),
            iconSize = sign,
        )
    }
}

/** The last row of the box: a button as wide as it. */
@Composable
private fun ShowAll(
    text: String,
    isOpen: Boolean,
    isSlim: Boolean,
    side: Dp,
    shape: Shape,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val turn by animateFloatAsState(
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
                    .padding(horizontal = side, vertical = if (isSlim) Space.space1 else BAR)
                    .clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(BAR),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = text,
                style =
                    MaterialTheme.typography.bodySmall
                        .copy(lineHeight = 20.sp)
                        .withFullLines(),
                color = colors.onCard,
            )
            Icon(
                imageVector = ChevronSign,
                contentDescription = null,
                modifier = Modifier.size(16.dp.grownWith(LETTERS)).rotate(turn),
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
private fun Modifier.line(
    color: Color,
    atTop: Boolean,
): Modifier =
    drawBehind {
        val high = EDGE.toPx()
        drawRect(color, topLeft = Offset(0f, if (atTop) 0f else size.height - high), size = Size(size.width, high))
    }

/** How wide the numbers are, with the room at both sides. There is always room for two digits. */
@Composable
private fun numbersWidth(
    last: Int,
    letters: CodeLetters,
): Dp = with(LocalDensity.current) { (maxOf(2, "$last".length) * letters.width).toDp() } + Space.space3 * 2

/** Takes so much room and no more. What is in it keeps its size, and lies around the middle. */
private fun Modifier.roomFor(sign: Dp): Modifier =
    layout { measurable, _ ->
        val larger = measurable.measure(Constraints())
        val room = sign.roundToPx()
        layout(room, room) { larger.place((room - larger.width) / 2, (room - larger.height) / 2) }
    }

/** A screen reader says these words, and not the ones that can be seen. */
private fun Modifier.saying(words: String): Modifier = clearAndSetSemantics { text = AnnotatedString(words) }

private fun SemanticsPropertyReceiver.group(index: Float) {
    isTraversalGroup = true
    traversalIndex = index
}

private val EDGE = 1.dp

/** Free above and below the words in the bars at the top and at the bottom. */
private val BAR = 6.dp

private val LETTERS = 12.sp

/** What a finger needs, in both directions. */
private val FINGER = 48.dp

/** The order for a screen reader: the name, copy, the code, "Show all". */
private const val COPY = 1f
private const val AFTER_COPY = 2f
private const val LAST = 3f
