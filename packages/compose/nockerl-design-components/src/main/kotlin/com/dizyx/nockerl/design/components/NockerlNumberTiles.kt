package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import java.math.BigDecimal
import java.math.RoundingMode

/**
 * One of the numbers of [NockerlNumberTiles].
 *
 * @property id names the number.
 * @property label what it is called, in one or two words.
 * @property own what it is as long as nobody changes it. It is gray then.
 * @property step how large one step of the slider is. The number has as many digits as its step.
 * @property min the smallest number.
 * @property max the largest number. A number without both ends is not shown, because nobody could say how far its slider
 *   goes.
 * @property value what somebody has set. Without it, the number is its [own] one.
 * @property off the number that turns it off. The tile says "off" then.
 */
@Immutable
data class NockerlNumber(
    val id: String,
    val label: String,
    val own: Double,
    val step: Double,
    val min: Double? = null,
    val max: Double? = null,
    val value: Double? = null,
    val off: Double? = null,
)

/**
 * **Several numbers at once, and one slider for all of them:** a tile for each number, and below them the slider of the one
 * that is chosen. It is for settings that most people leave alone, like the ones of a model. So a number that nobody has
 * changed is gray, and as soon as one is changed, "All back" stands at the end.
 *
 * A tap chooses a number, and with a second one somebody can type it.
 *
 * @param label what the numbers are, for a screen reader.
 * @param numbers the numbers, in this order.
 * @param onChange called with the `id` of a number and what it is now, for each step of the slider and each key that
 *   somebody types.
 * @param onReset called when somebody wants all of them as they were.
 * @param modifier outer modifier.
 */
@Composable
fun NockerlNumberTiles(
    label: String,
    numbers: List<NockerlNumber>,
    onChange: (id: String, value: Double) -> Unit,
    onReset: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shown = numbers.mapNotNull(::withEnds)
    if (shown.isEmpty()) return
    var picked by rememberSaveable { mutableStateOf<String?>(null) }
    var typed by remember { mutableStateOf<String?>(null) }
    // So often a key has ended the typing, or pressed "All back". Then the chosen tile has the keyboard again.
    var returns by remember { mutableIntStateOf(0) }
    val here = remember { FocusRequester() }
    val chosen = shown.firstOrNull { it.id == picked } ?: shown.first()
    val set = { value: Double -> if (value != chosen.now) onChange(chosen.id, value) }

    Column(modifier = modifier) {
        val tiles =
            @Composable {
                for (one in shown) {
                    key(one.id) {
                        if (one === chosen && one.id == typed) {
                            NumberField(one, set) { byKey ->
                                if (typed == one.id) typed = null
                                if (byKey) returns++
                            }
                        } else {
                            NumberTile(one, one === chosen, if (one === chosen) here else null) {
                                typed = one.id.takeIf { one === chosen }
                                picked = one.id
                            }
                        }
                    }
                }
                BackTile(isThere = shown.any { it.isChanged }) {
                    typed = null
                    onReset()
                    returns++
                }
            }
        val least = SIDE * 2 + LONGEST_NAME.grownWith(12.sp)
        Layout(
            contents = listOf(tiles),
            modifier = Modifier.selectableGroup().semantics { contentDescription = label },
            measurePolicy = remember(least) { FourBeside(least) },
        )
        SliderOf(chosen) { value ->
            typed = null
            set(value)
        }
    }
    LaunchedEffect(returns) { if (returns > 0) here.requestFocus() }
}

/** The slider of the chosen number, with its smallest and its largest one at the ends. */
@Composable
private fun SliderOf(
    one: ShownNumber,
    onChange: (Double) -> Unit,
) = Row(
    modifier = Modifier.padding(start = 4.dp, top = 4.dp, end = 4.dp),
    horizontalArrangement = Arrangement.spacedBy(12.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    val end =
        @Composable { value: Double ->
            val ink = LocalNockerlColors.current.onChromeMuted
            Text(one.end(value), Modifier.clearAndSetSemantics {}, ink, style = nameStyle(), maxLines = 1)
        }
    end(one.min)
    NockerlSlider(
        value = one.now.toFloat(),
        onValueChange = { onChange(it.exactly()) },
        contentDescription = one.label,
        modifier = Modifier.weight(1f),
        valueRange = one.min.toFloat()..one.max.toFloat(),
        step = one.step.toFloat(),
        valueText = { one.said(it.exactly()) },
    )
    end(one.max)
}

/** A number that one can choose. All of it is one button. */
@Composable
private fun NumberTile(
    one: ShownNumber,
    isChosen: Boolean,
    focus: FocusRequester?,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val said = one.said(one.now)
    NumberWords(
        name = one.label,
        ink = if (isChosen) colors.accentPrimary else colors.onChromeMuted,
        modifier =
            Modifier
                .then(if (focus != null) Modifier.focusRequester(focus) else Modifier)
                .ringForKeys(source, corner = FLAT_TILE_CORNER)
                .flatTile(isChosen)
                .selectable(
                    selected = isChosen,
                    interactionSource = source,
                    indication = LocalIndication.current,
                    role = Role.RadioButton,
                    onClick = onClick,
                ).clearAndSetSemantics {
                    contentDescription = "${one.label}, $said" + if (one.isChanged) ", changed" else ""
                    // A screen reader has no second press for something that is chosen.
                    if (isChosen) {
                        customActions =
                            listOf(CustomAccessibilityAction("Type it") { true.also { onClick() } })
                    }
                },
    ) {
        val ink = if (one.isChanged) colors.onChrome else colors.onChromeMuted
        Text(said, color = ink, style = numberStyle(), maxLines = 1, softWrap = false)
    }
}

/**
 * The same tile while somebody types. All of it is marked at first, so that the first key replaces it.
 *
 * @param onEnd called when somebody is done, with `true` when it was a key.
 */
@Composable
private fun NumberField(
    one: ShownNumber,
    onChange: (Double) -> Unit,
    onEnd: (byKey: Boolean) -> Unit,
) {
    val colors = LocalNockerlColors.current
    val before = remember { one.now }
    var text by remember { mutableStateOf(one.said(before).let { TextFieldValue(it, TextRange(0, it.length)) }) }
    val here = remember { FocusRequester() }
    var hadFocus by remember { mutableStateOf(false) }
    val end by rememberUpdatedState(onEnd)
    BasicTextField(
        value = text,
        onValueChange = {
            val isNew = it.text != text.text
            text = it
            if (isNew) onChange(one.read(it.text) ?: before)
        },
        modifier =
            Modifier
                .focusRequester(here)
                .onFocusChanged {
                    if (hadFocus && !it.isFocused) end(false)
                    hadFocus = it.isFocused
                }.onPreviewKeyEvent {
                    val takesBack = it.key == Key.Escape
                    if (takesBack && it.type == KeyEventType.KeyDown) {
                        onChange(before)
                        end(true)
                    }
                    takesBack
                }.flatTile(isChosen = true)
                .semantics { contentDescription = one.label },
        textStyle = numberStyle().copy(color = colors.onChrome),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { end(true) }),
        singleLine = true,
        cursorBrush = SolidColor(colors.accentPrimary),
        decorationBox = { field ->
            NumberWords(one.label, colors.accentPrimary) { Box(modifier = Modifier.fillMaxWidth()) { field() } }
        },
    )
    LaunchedEffect(Unit) { here.requestFocus() }
    // Another model may have other numbers. Then this one is gone, and nobody types it any more.
    DisposableEffect(Unit) { onDispose { end(false) } }
}

/** It keeps its place while nothing is changed. Otherwise the slider would jump away below a finger. */
@Composable
private fun BackTile(
    isThere: Boolean,
    onClick: () -> Unit,
) {
    val gray = LocalNockerlColors.current.onChromeMuted
    val source = remember { MutableInteractionSource() }
    val seen by animateFloatAsState(if (isThere) 1f else 0f, tween(durationMillis = 160), label = "all back")
    NumberWords(
        name = "All back",
        ink = gray,
        modifier =
            Modifier
                .graphicsLayer { alpha = seen }
                .then(if (isThere) Modifier else Modifier.clearAndSetSemantics {})
                .ringForKeys(source, corner = FLAT_TILE_CORNER)
                .clip(NockerlControlShape)
                .clickable(source, LocalIndication.current, isThere, role = Role.Button, onClick = onClick),
    ) {
        Box(Modifier.height(numberStyle().lineInDp()), contentAlignment = Alignment.CenterStart) {
            Icon(RefreshSign, contentDescription = null, Modifier.size(18.dp.grownWith(22.sp)), tint = gray)
        }
    }
}

/** What stands in a tile: the number, and its name below. */
@Composable
private fun NumberWords(
    name: String,
    ink: Color,
    modifier: Modifier = Modifier,
    number: @Composable () -> Unit,
) = Column(
    modifier = modifier.padding(start = SIDE, top = 10.dp, end = SIDE, bottom = 8.dp),
    verticalArrangement = Arrangement.spacedBy(2.dp),
) {
    number()
    Text(text = name, color = ink, style = nameStyle())
}

/** Letters of this size reach further than their line. Without the last two, Compose would make the line higher for them. */
@Composable
private fun numberStyle(): TextStyle =
    lightStyle(22.sp, 26.sp).copy(
        fontWeight = FontWeight.ExtraLight,
        lineHeightStyle =
            LineHeightStyle(
                alignment = LineHeightStyle.Alignment.Center,
                trim = LineHeightStyle.Trim.Both,
                mode = LineHeightStyle.Mode.Tight,
            ),
    )

@Composable
private fun nameStyle(): TextStyle = lightStyle(12.sp, 16.sp).withFullLines()

/** A number, as one sees it. */
private class ShownNumber(
    private val of: NockerlNumber,
    val min: Double,
    val max: Double,
) {
    val id = of.id
    val label = of.label
    val step = of.step
    val now = of.value ?: of.own
    private val digits = maxOf(0, BigDecimal(step.toString()).stripTrailingZeros().scale())
    val isChanged = said(now) != said(of.own)

    /** With as many digits as its step has. */
    fun said(value: Double): String = if (value == of.off) OFF else rounded(value).toPlainString()

    /** At the ends of the slider stands the number alone, without the digits of its step. */
    fun end(value: Double): String =
        if (value == of.off) OFF else BigDecimal(value.toString()).stripTrailingZeros().toPlainString()

    /** What somebody has typed, as a number that this one can be. It may lie between two steps of the slider. */
    fun read(text: String): Double? {
        val words = text.trim().replace(',', '.').lowercase()
        if (words == OFF) return of.off
        val value = words.toDoubleOrNull()?.takeUnless { it.isNaN() } ?: return null
        return rounded(value.coerceIn(min, max)).toDouble().coerceIn(min, max)
    }

    private fun rounded(value: Double) = BigDecimal(value.toString()).setScale(digits, RoundingMode.HALF_UP)
}

private fun withEnds(one: NockerlNumber): ShownNumber? {
    val (min, max) = (one.min ?: return null) to (one.max ?: return null)
    return if (min <= max) ShownNumber(one, min, max) else null
}

/** 0.6 is not 0.6000000238, which is what the slider means by it. */
private fun Float.exactly(): Double = toString().toDouble()

/** Tiles that are all equally wide: four in a row, or as many as have the [least] room that each of them needs. */
private class FourBeside(
    private val least: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val gap = 8.dp.roundToPx()
        val need = least.toPx().toInt()
        val room = if (width == Constraints.Infinity) FOUR * (need + gap) - gap else width
        val beside = ((room + gap) / (need + gap)).coerceIn(1, FOUR)
        val left = { i: Int -> i * (room + gap) / beside }
        val wide = { i: Int -> left(i + 1) - gap - left(i) }
        var y = 0
        for (row in parts.single().chunked(beside)) {
            val high = row.withIndex().maxOf { (i, tile) -> tile.heightIn(wide(i)) }
            row.forEachIndexed { i, tile -> tile.fill(IntSize(wide(i), high)).at(left(i), y) }
            y += high + gap
        }
        return IntSize(room, y - gap)
    }
}

private const val FOUR = 4
private const val OFF = "off"

/** At both sides of the words, with the edge of 1. */
private val SIDE = 11.dp

/** "Temperature" needs so much room. */
private val LONGEST_NAME = 69.dp
