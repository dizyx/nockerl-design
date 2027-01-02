package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.WindowInfo
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.LocalNockerlWaves
import com.dizyx.nockerl.design.components.NockerlAppShell
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlNavStop
import com.dizyx.nockerl.design.components.NockerlWaves
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * When [NockerlFacetedBackground] runs, rests, wakes up, and where it paints.
 *
 * One dp is one pixel here, so the screen is 411 by 891 pixels.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class FacetedBackgroundTest {
    @Before
    fun host() = declareHostActivity()

    private class FakeWindowInfo(
        focused: Boolean = true,
    ) : WindowInfo {
        override var isWindowFocused by mutableStateOf(focused)
    }

    @Test
    fun `with the animations of the system off it shows the still frame and runs no clock`() {
        val still = stillFrame()
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) { NockerlFacetedBackground() }
            }
            mainClock.advanceTimeBy(100)
            assertTrue("at the start", screenshot().sameAs(still))
            assertEquals("no ticks with animations off", 0, countInvalidations(SOME_SECONDS))
            assertTrue("later", screenshot().sameAs(still))
        }
    }

    @Test
    fun `it follows the setting while it is on the screen`() {
        val system = AnimationScale(1f)
        runComposeUiTest(effectContext = system) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) { NockerlFacetedBackground() }
            }
            mainClock.advanceTimeBy(100)
            val whileRunning = countInvalidations(1_000)
            assertTrue("moving: $whileRunning", whileRunning >= 20)

            system.change(to = 0f)
            mainClock.advanceTimeBy(200)
            assertEquals("stopped when turned off", 0, countInvalidations(2_000))

            system.change(to = 1f)
            mainClock.advanceTimeBy(200)
            val resumed = countInvalidations(1_000)
            assertTrue("resumed when turned on again: $resumed", resumed >= 20)
        }
    }

    /** A recomposition builds modifiers again, so the motion must only invalidate draw. */
    @Test
    fun `its motion only draws and never recomposes`() {
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) { NockerlFacetedBackground() }
            }
            mainClock.advanceTimeBy(500)
            drawHost()
            val beforeRecompositions = recompositions()
            val draws = countInvalidations(SOME_SECONDS)
            assertTrue("drew ~120 frames: $draws", draws >= 90)
            assertEquals("never recomposed", beforeRecompositions, recompositions())
        }
    }

    @Test
    fun `it rests after two minutes and wakes on pointer on ground with content`() {
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    NockerlFacetedBackground(modifier = Modifier.fillMaxSize().testTag("ground")) {
                        Text("Content")
                    }
                }
            }
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("stopped while resting", 0, countInvalidations(5_000))

            onNodeWithTag("ground").performClick()
            val woke = countInvalidations(1_000)
            assertTrue("woke on pointer: $woke", woke >= 20)
        }
    }

    @Test
    fun `it wakes on pointer on NockerlNavLine and NockerlAppShell`() {
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    NockerlNavLine(
                        projects = listOf(NockerlNavStop("pond", "Pond")),
                        open = "pond",
                        onOpen = {},
                        modifier = Modifier.testTag("nav"),
                    ) {
                        Box(Modifier.fillMaxSize())
                    }
                }
            }
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("nav resting", 0, countInvalidations(5_000))

            onNodeWithTag("nav").performClick()
            val woke = countInvalidations(1_000)
            assertTrue("nav woke on pointer: $woke", woke >= 20)
        }

        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    NockerlAppShell(
                        nav = { Text("Home") },
                        modifier = Modifier.testTag("shell"),
                    ) {
                        Box(Modifier.fillMaxSize())
                    }
                }
            }
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("shell resting", 0, countInvalidations(5_000))

            onNodeWithTag("shell").performClick()
            val woke = countInvalidations(1_000)
            assertTrue("shell woke on pointer: $woke", woke >= 20)
        }
    }

    @Test
    fun `it wakes on text changing in NockerlChatInput and sends a wave on send`() {
        val waves = NockerlWaves()
        var value by mutableStateOf("")
        val state = TextFieldState("")
        lateinit var focusManager: FocusManager
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                focusManager = LocalFocusManager.current
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalNockerlWaves provides waves) {
                        Box(Modifier.fillMaxSize()) {
                            NockerlFacetedBackground(modifier = Modifier.matchParentSize())
                            Column {
                                NockerlChatInput(
                                    value = value,
                                    onValueChange = { value = it },
                                    onSend = { value = "" },
                                    onMic = {},
                                    placeholder = "First field",
                                )
                                NockerlChatInput(
                                    state = state,
                                    onSend = {},
                                    onMic = {},
                                    placeholder = "Second field",
                                )
                            }
                        }
                    }
                }
            }
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("resting before typing", 0, countInvalidations(5_000))

            // Typing in value overload wakes the ground.
            onNodeWithText("First field").performTextInput("Hello")
            val wokeByValue = countInvalidations(1_000)
            assertTrue("woke on value text change: $wokeByValue", wokeByValue >= 20)

            // Clear focus so the field's blinking cursor does not invalidate the host view.
            runOnIdle { focusManager.clearFocus() }
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("resting before state edit", 0, countInvalidations(5_000))

            runOnIdle { state.edit { append("Hi") } }
            val wokeByState = countInvalidations(1_000)
            assertTrue("woke on TextFieldState change: $wokeByState", wokeByState >= 20)

            // Let it rest again, then send from chat input (dispatches wave on its own).
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("resting before send", 0, countInvalidations(5_000))

            onAllNodes(hasContentDescription("Send"))[0].performClick()
            val wokeBySend = countInvalidations(2_000)
            assertTrue("woke by send wave: $wokeBySend", wokeBySend >= 40)
            // After the wave ends (WAVE_LASTS = 4.5s), it returns to rest.
            mainClock.advanceTimeBy(4_000)
            assertEquals("rests again after send wave", 0, countInvalidations(5_000))
        }
    }

    @Test
    fun `it wakes on window focus, wave during rest, and ignores programmatic scroll`() {
        val waves = NockerlWaves()
        val windowInfo = FakeWindowInfo(focused = true)
        lateinit var scrollState: ScrollState
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                scrollState = rememberScrollState()
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(
                        LocalNockerlWaves provides waves,
                        LocalWindowInfo provides windowInfo,
                    ) {
                        Box(Modifier.fillMaxSize()) {
                            NockerlFacetedBackground(modifier = Modifier.matchParentSize())
                            Column(Modifier.fillMaxSize().verticalScroll(scrollState)) {
                                Box(Modifier.height(2000.dp))
                            }
                        }
                    }
                }
            }
            mainClock.advanceTimeBy(REST_MILLIS)
            assertEquals("resting", 0, countInvalidations(5_000))

            // Programmatic scroll alone must not wake the ground.
            runOnIdle { scrollState.dispatchRawDelta(100f) }
            assertEquals("programmatic scroll did not wake", 0, countInvalidations(2_000))

            // Wave during rest wakes it for WAVE_LASTS, then lets it rest again.
            waves.answer()
            val midWave = countInvalidations(2_000)
            assertTrue("wave woke resting ground: $midWave", midWave >= 40)
            mainClock.advanceTimeBy(4_000)
            assertEquals("rests again after wave", 0, countInvalidations(5_000))

            // Window losing and regaining focus wakes it.
            Snapshot.withMutableSnapshot { windowInfo.isWindowFocused = false }
            mainClock.advanceTimeBy(100)
            Snapshot.withMutableSnapshot { windowInfo.isWindowFocused = true }
            mainClock.advanceTimeBy(100)
            val wokeByFocus = countInvalidations(1_000)
            assertTrue("woke on window focus: $wokeByFocus", wokeByFocus >= 20)
        }
    }

    @Test
    fun `two grounds keep running when the first leaves composition`() {
        var showFirst by mutableStateOf(true)
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.fillMaxSize()) {
                        if (showFirst) {
                            NockerlFacetedBackground(modifier = Modifier.matchParentSize())
                        }
                        NockerlFacetedBackground(modifier = Modifier.matchParentSize())
                    }
                }
            }
            mainClock.advanceTimeBy(500)
            assertTrue(countInvalidations(500) >= 10)
            showFirst = false
            mainClock.advanceTimeBy(100)
            val afterHandoff = countInvalidations(1_000)
            assertTrue("second ground continues at 30 fps: $afterHandoff", afterHandoff >= 25)
        }
    }

    @Test
    fun `NockerlTheme selects the ground and each ground draws a distinct still picture`() {
        lateinit var plates: Bitmap
        lateinit var ribbons: Bitmap
        runComposeUiTest {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK, ground = NockerlGround.PLATES) {
                    NockerlFacetedBackground(animate = false)
                }
            }
            plates = screenshot()
        }
        runComposeUiTest {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK, ground = NockerlGround.RIBBONS) {
                    NockerlFacetedBackground(animate = false)
                }
            }
            ribbons = screenshot()
        }
        assertFalse("plates and ribbons must differ", plates.sameAs(ribbons))
    }

    @Test
    fun `it stays inside its own edge`() =
        runComposeUiTest {
            setContent {
                Box(modifier = Modifier.fillMaxSize().background(Color.Magenta)) {
                    NockerlFacetedBackground(modifier = Modifier.padding(EDGE.dp), animate = false)
                }
            }
            val screen = screenshot()
            val pixels = IntArray(screen.width * screen.height)
            screen.getPixels(pixels, 0, screen.width, 0, 0, screen.width, screen.height)
            val painted = pixels.indices.filter { pixels[it] != Color.Magenta.toArgb() }
            assertEquals("left", EDGE, painted.minOf { it % screen.width })
            assertEquals("right", screen.width - EDGE - 1, painted.maxOf { it % screen.width })
            assertEquals("top", EDGE, painted.first() / screen.width)
            assertEquals("bottom", screen.height - EDGE - 1, painted.last() / screen.width)
        }

    /** Draws the Compose host once onto a software canvas so snapshot draw observers subscribe and dirty flags clear. */
    private fun ComposeUiTest.drawHost() {
        val view = (onAllNodes(isRoot())[0].fetchSemanticsNode().root as ViewRootForTest).view
        val bmp =
            Bitmap.createBitmap(
                view.width.coerceAtLeast(1),
                view.height.coerceAtLeast(1),
                Bitmap.Config.ARGB_8888,
            )
        view.draw(Canvas(bmp))
        bmp.recycle()
    }

    /** Counts how many times Compose invalidates the host view for redraw over [durationMillis]. */
    private fun ComposeUiTest.countInvalidations(durationMillis: Long): Int {
        val view = (onAllNodes(isRoot())[0].fetchSemanticsNode().root as ViewRootForTest).view
        val bmp =
            Bitmap.createBitmap(
                view.width.coerceAtLeast(1),
                view.height.coerceAtLeast(1),
                Bitmap.Config.ARGB_8888,
            )
        val canvas = Canvas(bmp)
        view.draw(canvas)
        var count = 0
        var elapsed = 0L
        while (elapsed < durationMillis) {
            val step = minOf(34L, durationMillis - elapsed)
            mainClock.advanceTimeBy(step)
            elapsed += step
            if (view.isDirty) {
                count++
                view.draw(canvas)
            }
        }
        bmp.recycle()
        return count
    }

    /** What `animate = false` shows, now and some seconds later. */
    private fun stillFrame(): Bitmap {
        lateinit var still: Bitmap
        runComposeUiTest(effectContext = AnimationScale(1f)) {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) { NockerlFacetedBackground(animate = false) }
            }
            mainClock.advanceTimeBy(100)
            still = screenshot()
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertTrue("animate = false", screenshot().sameAs(still))
        }
        return still
    }

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    private companion object {
        const val SOME_SECONDS = 4_000L
        const val REST_MILLIS = 127_000L
        const val EDGE = 60
    }
}
