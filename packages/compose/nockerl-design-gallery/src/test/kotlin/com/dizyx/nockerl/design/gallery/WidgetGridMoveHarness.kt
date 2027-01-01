package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFilterKind
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetShape
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlin.math.abs

/**
 * Shared test harness for holding, moving, menu, keyboard, and TalkBack tests on [NockerlWidgetGrid].
 *
 * Mirrors the web's `pictures/grid.ts` shorthand: lowercase letters are squares, uppercase letters are tall, digits `1..4`
 * are wide, and `5..9` are large.
 */
@OptIn(ExperimentalTestApi::class)
internal class WidgetGridHarness(
    widgets: String = "abcdefg",
    shown: String? = null,
    wide: Int = 852,
    high: Int = 970,
    var isDeaf: Boolean = false,
    var canOrder: Boolean = true,
    var canRemove: Boolean = true,
    var hasPlus: Boolean = true,
    var growsIds: Map<String, NockerlWidgetShape> = emptyMap(),
    var named: Map<String, String> = emptyMap(),
    var isMirrored: Boolean = false,
    var fontScale: Float = 1f,
    var withPill: Boolean = false,
) {
    var widgets by mutableStateOf(widgets)
    var shown by mutableStateOf(shown)
    var large by mutableStateOf<List<String>>(emptyList())
    var wide by mutableIntStateOf(wide)
    var high by mutableIntStateOf(high)
    var isGone by mutableStateOf(false)
    val scroll = ScrollState(0)
    val calls = mutableListOf<String>()
    val felt = mutableListOf<HapticFeedbackType>()
    val compositions = mutableMapOf<String, Int>()
    lateinit var input: InputModeManager

    private val manyRows =
        NockerlWidgetBody.Rows(
            List(18) { i -> NockerlWidgetRow("r$i", "Row ${i + 1}", end = "${i + 1}m") },
        )

    fun shapeOf(ch: Char): NockerlWidgetShape =
        when (ch) {
            in 'A'..'Z' -> TALL
            in '1'..'4' -> WIDE
            in '5'..'9' -> LARGE
            else -> SQUARE
        }

    fun nameOf(id: String): String = named[id] ?: id

    fun items(): List<NockerlWidgetGridItem> =
        widgets.map { ch ->
            val id = "$ch"
            NockerlWidgetGridItem(id, nameOf(id), shapeOf(ch), grows = growsIds[id])
        }

    fun drainCalls(): List<String> = calls.toList().also { calls.clear() }

    @Composable
    fun GridContent() {
        input = LocalInputModeManager.current
        val hand =
            object : HapticFeedback {
                override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                    felt += hapticFeedbackType
                }
            }
        CompositionLocalProvider(
            LocalHapticFeedback provides hand,
            LocalLayoutDirection provides if (isMirrored) LayoutDirection.Rtl else LayoutDirection.Ltr,
        ) {
            if (!isGone) {
                if (withPill) {
                    NockerlFilterPill(
                        count = widgets.length,
                        says = "widgets",
                        value = NockerlFilterValue(),
                        onChange = {},
                        kinds = listOf(NockerlFilterKind("logs", "Logs", WidgetSigns.load.icon)),
                        modifier = Modifier.width(wide.dp).height(high.dp),
                    ) { free ->
                        Column(
                            Modifier
                                .fillMaxSize()
                                .verticalScroll(scroll)
                                .padding(bottom = free),
                        ) {
                            Grid()
                        }
                    }
                } else {
                    Column(Modifier.width(wide.dp).height(high.dp).verticalScroll(scroll)) {
                        Grid()
                    }
                }
            }
        }
    }

    @Composable
    private fun Grid() {
        NockerlWidgetGrid(
            widgets = items(),
            modifier = Modifier.testTag("grid"),
            shown = shown?.map { "$it" },
            large = if (growsIds.isEmpty()) null else large,
            onLarge =
                if (growsIds.isEmpty()) {
                    null
                } else {
                    { ids ->
                        calls += "large ${ids.joinToString("")}"
                        if (!isDeaf) large = ids
                    }
                },
            onOrder =
                if (canOrder) {
                    { ids ->
                        calls += "order ${ids.joinToString("")}"
                        if (!isDeaf) widgets = ids.joinToString("")
                    }
                } else {
                    null
                },
            onRemove =
                if (canRemove) {
                    { id ->
                        calls += "remove $id"
                        if (!isDeaf) widgets = widgets.replace(id, "")
                    }
                } else {
                    null
                },
            onAdd = if (hasPlus) ({ calls += "add" }) else null,
        ) { id, isLarge ->
            compositions[id] = (compositions[id] ?: 0) + 1
            NockerlWidget(
                title = nameOf(id),
                modifier = Modifier.testTag("card-$id"),
                value = "3",
                body = if (id in growsIds) manyRows else null,
                largeBody = if (isLarge && id in growsIds) listOf(NockerlWidgetLargeBody(manyRows)) else emptyList(),
                onOpen = { row -> calls += if (row == null) "open $id" else "open $id/$row" },
            )
        }
    }

    fun show(
        reducedMotion: Boolean = false,
        then: ComposeUiTest.() -> Unit,
    ) {
        val scale = AnimationScale(if (reducedMotion) 0f else 1f)
        runComposeUiTest(effectContext = scale) {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalDensity provides Density(1f, fontScale)) {
                        GridContent()
                    }
                }
            }
            waitForIdle()
            then()
        }
    }
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.cardPlace(id: String): Rect = onNodeWithTag("card-$id").fetchSemanticsNode().boundsInRoot

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.cardCorner(id: String): Offset = cardPlace(id).topLeft

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.cardCenter(id: String): Offset = cardPlace(id).center

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.cardHeadPoint(id: String): Offset =
    cardPlace(id).run { Offset(left + width * 0.4f, top + 20f) }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.cardHead(name: String) =
    onNode(isHeading() and hasContentDescription(name, substring = true))

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.rests(ms: Long = 900L) {
    val steps = (ms / 16L).toInt().coerceAtLeast(1)
    repeat(steps) {
        mainClock.advanceTimeBy(16L)
        waitForIdle()
    }
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.gridSays(): String =
    onNode(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
        .fetchSemanticsNode()
        .config
        .getOrNull(SemanticsProperties.ContentDescription)
        .orEmpty()
        .joinToString()
        .replace("\u200B", "")

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.reachHead(
    harness: WidgetGridHarness,
    name: String,
) {
    runOnIdle { harness.input.requestInputMode(InputMode.Keyboard) }
    cardHead(name).requestFocus()
    waitForIdle()
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.mouseDrag(
    from: Offset,
    to: Offset,
    steps: Int = 6,
    release: Boolean = true,
) {
    onRoot().performMouseInput {
        moveTo(from)
        press()
        for (i in 1..steps) {
            moveTo(from + (to - from) * (i.toFloat() / steps))
        }
        if (release) release()
    }
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.touchHold(
    at: Offset,
    waitMs: Long = 440L,
) {
    onRoot().performTouchInput { down(at) }
    mainClock.advanceTimeBy(waitMs)
    waitForIdle()
}

internal fun near(
    one: Float,
    other: Float,
    by: Float = 3f,
): Boolean = abs(one - other) <= by
