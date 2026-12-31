package com.dizyx.nockerl.design.gallery

import android.content.res.Configuration
import android.content.res.Configuration.HARDKEYBOARDHIDDEN_NO
import android.content.res.Configuration.HARDKEYBOARDHIDDEN_YES
import android.graphics.Bitmap
import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.state.ToggleableState.On
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.MainTestClock
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.SemanticsNodeInteractionCollection
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasContentDescriptionExactly
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.core.graphics.blue
import androidx.core.graphics.green
import androidx.core.graphics.red
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

@OptIn(ExperimentalTestApi::class)
/** A page of an app with some widgets and their filter, and everything that the app has heard. */
internal class FilterPages(
    wide: Int = 443,
    high: Int = 860,
) {
    var size by mutableStateOf(wide to high)
    var value by mutableStateOf(NockerlFilterValue())
    var tried by mutableStateOf<NockerlFilterValue?>(null)

    /** Another number than there are widgets. */
    var count by mutableStateOf<Int?>(null)
    var projects by mutableStateOf(FilterProjects)
    var hasKinds by mutableStateOf(true)
    var hasGroups by mutableStateOf(true)

    /** Whether it is open, when the app says that. */
    var expanded by mutableStateOf<Boolean?>(null)

    /** The app shows what somebody only rests on. */
    var tries = false
    var insets by mutableStateOf(WindowInsets(0))

    /** What the app has around it. */
    var around: Modifier = Modifier
    var direction by mutableStateOf(LayoutDirection.Ltr)

    /** How large somebody has made his letters. */
    var letters by mutableStateOf(1f)

    /** Nothing but its color is there, so everything else belongs to the filter. */
    var isEmpty by mutableStateOf(false)

    /** There is a keyboard beside the one on the screen. */
    var hasKeys = false

    /** Somebody has turned animations off when this is 0. */
    val speed = AnimationScale(1f)
    val page = LazyGridState()
    lateinit var input: InputModeManager
    lateinit var back: OnBackPressedDispatcher
    lateinit var scope: CoroutineScope

    /** What the app has heard since somebody has asked the last time, and what a finger has felt. */
    private val all = mutableListOf<String>()
    private val felt = mutableListOf<HapticFeedbackType>()

    fun heard(): List<String> = all.toList().also { all.clear() }

    fun felt(): List<HapticFeedbackType> = felt.toList().also { felt.clear() }

    private val hand =
        object : HapticFeedback {
            override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                felt += hapticFeedbackType
            }
        }

    @Composable
    private fun Page() {
        val shown = shownFor(tried ?: value)
        NockerlFilterPill(
            count = count ?: shown.size,
            says = "widgets",
            value = value,
            onChange = {
                all += "chose ${it.said()}"
                value = it
            },
            modifier = around.size(size.first.dp, size.second.dp).testTag(PAGE),
            kinds = if (hasKinds) kindsFor(tried ?: value) else emptyList(),
            groups = if (hasGroups) FilterGroups else emptyList(),
            projects = projects.map { if (hasGroups) it else it.copy(group = null) },
            last = FilterLast,
            onTry = if (tries) ::tries else null,
            pageState = page,
            expanded = expanded,
            onExpandedChange = { all += if (it) "opened" else "closed" },
            insets = insets,
        ) { free ->
            Column(Modifier.fillMaxSize().background(GROUND)) {
                if (isEmpty) return@Column
                Text("Something else", Modifier.clickable { all += "pressed on the page" }.padding(16.dp))
                WidgetGrid(shown, page, PaddingValues(12.dp, 24.dp, 12.dp, free))
            }
        }
    }

    private fun tries(next: NockerlFilterValue?) {
        all += "tries ${next?.said() ?: "nothing"}"
        tried = next
    }

    /** Shows it, and does something with it as soon as everything has its place. */
    fun show(then: FilterHand.() -> Unit) =
        runComposeUiTest(effectContext = speed) {
            setContent {
                input = LocalInputModeManager.current
                scope = rememberCoroutineScope()
                back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(
                        LocalLayoutDirection provides direction,
                        LocalDensity provides Density(1f, letters),
                        LocalHapticFeedback provides hand,
                        LocalConfiguration provides Configuration(LocalConfiguration.current).withKeys(hasKeys),
                    ) { Page() }
                }
            }
            waitForIdle()
            FilterHand(this, this@FilterPages).then()
        }
}

/** What somebody does on such a page, and what he sees there. */
@OptIn(ExperimentalTestApi::class)
internal class FilterHand(
    val test: ComposeUiTest,
    val its: FilterPages,
) {
    val clock: MainTestClock get() = test.mainClock

    fun waitForIdle() = test.waitForIdle()

    fun <T> runOnIdle(does: () -> T): T = test.runOnIdle(does)

    fun onAllNodes(whichAre: SemanticsMatcher): SemanticsNodeInteractionCollection = test.onAllNodes(whichAre)

    fun screenshot(): Bitmap = test.screenshot()

    val pill: SemanticsNodeInteraction get() = test.onNode(hasContentDescription("Filter, ", substring = true))

    fun thing(name: String): SemanticsNodeInteraction = test.onNode(hasContentDescriptionExactly(name))

    fun isThere(name: String): Boolean =
        onAllNodes(hasContentDescriptionExactly(name)).fetchSemanticsNodes().isNotEmpty()

    fun place(name: String): Rect = thing(name).fetchSemanticsNode().boundsInRoot

    fun pillPlace(): Rect = pill.fetchSemanticsNode().boundsInRoot

    /** What a screen reader hears about the pill. */
    fun said(): String = pill.fetchSemanticsNode().config[SemanticsProperties.ContentDescription].single()

    fun isOpen(): Boolean = SemanticsActions.Collapse in pill.fetchSemanticsNode().config

    fun isOn(name: String): Boolean =
        thing(name).fetchSemanticsNode().config.run {
            getOrNull(SemanticsProperties.Selected) ?: (getOrNull(SemanticsProperties.ToggleableState) == On)
        }

    fun focused(): String? =
        onAllNodes(isFocused()).fetchSemanticsNodes().singleOrNull()?.config?.run {
            getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
        }

    /** A finger on the page itself, so whatever is there gets it. */
    fun finger(does: TouchInjectionScope.() -> Unit) {
        test.onRoot().performTouchInput(does)
    }

    fun tap(at: Offset) {
        finger { click(at) }
        waitForIdle()
    }

    fun tap(name: String) = tap(place(name).center)

    fun tapPill() = tap(pillPlace().center)

    /** Holds it for so long that it is taken as well as the others. */
    fun hold(name: String) {
        finger { longClick(place(name).center) }
        waitForIdle()
    }

    /** Pulls the page so far down, and up with less than 0. A finger needs a few pixels before that counts. */
    fun scroll(by: Float) {
        finger {
            val way = if (by > 0) -1 else 1
            down(Offset(width / 3f, 420f))
            moveBy(Offset(0f, way * viewConfiguration.touchSlop))
            repeat(8) { moveBy(Offset(0f, -by / 8)) }
            // Whoever stops before he lets go has not thrown it.
            advanceEventTime(200)
            move()
            up()
        }
        waitForIdle()
    }

    /** Presses these keys. The first of them says that somebody uses a keyboard now, and it is at the first thing then. */
    fun press(keys: List<Key>) {
        runOnIdle { its.input.requestInputMode(InputMode.Keyboard) }
        for (key in keys) {
            onAllNodes(isRoot()).onFirst().performKeyInput { pressKey(key) }
            waitForIdle()
        }
    }

    fun press(key: Key) = press(listOf(key))

    /** Lets so many thousandths of a second pass, one picture after the other. */
    fun passes(
        time: Int,
        looks: () -> Unit = {},
    ) = repeat(time / 16) {
        clock.advanceTimeByFrame()
        waitForIdle()
        looks()
    }

    /** The app moves the page there. */
    fun goesTo(index: Int) {
        runOnIdle { its.scope.launch { its.page.animateScrollToItem(index) } }
        waitForIdle()
    }

    /** How much of the cyan edge is there: everything of the closed pill, or nothing when it has fallen. */
    fun edge(): Rect? = screenshot().cyan()
}

private fun Configuration.withKeys(hasKeys: Boolean) =
    apply {
        keyboard = if (hasKeys) Configuration.KEYBOARD_QWERTY else Configuration.KEYBOARD_NOKEYS
        hardKeyboardHidden = if (hasKeys) HARDKEYBOARDHIDDEN_NO else HARDKEYBOARDHIDDEN_YES
    }

/** Pulls down from there. Whoever [rests] before he lets go has not thrown it. */
internal fun TouchInjectionScope.drags(
    from: Offset,
    by: Float,
    rests: Boolean = true,
    letsGo: Boolean = true,
) {
    down(from)
    repeat(8) { moveBy(Offset(0.5f, by / 8), delayMillis = 16) }
    if (rests) moveBy(Offset.Zero, delayMillis = 200)
    if (letsGo) up()
}

/** The room of everything on it that is as cyan as an edge. */
internal fun Bitmap.cyan(): Rect? {
    val at = colors().withIndex().filter { (_, color) -> color.isCyan() }.map { (i, _) -> i % width to i / width }
    if (at.isEmpty()) return null
    val (xs, ys) = at.map { it.first } to at.map { it.second }
    return Rect(xs.min().toFloat(), ys.min().toFloat(), xs.max() + 1f, ys.max() + 1f)
}

internal fun Int.isCyan(): Boolean = red < 90 && green > 120 && blue > 140 && blue - red > 90

/** What an app hears, in a few words. */
private fun NockerlFilterValue.said(): String =
    listOfNotNull(
        kind,
        group,
        projects.joinToString(" ").ifEmpty { null },
    ).joinToString(", ").ifEmpty { "nothing" }

private const val PAGE = "page"

/** On this gray, one sees everything that does not belong there, whether it is lighter or darker. */
internal val GROUND = Color(0xFF6E7278)
