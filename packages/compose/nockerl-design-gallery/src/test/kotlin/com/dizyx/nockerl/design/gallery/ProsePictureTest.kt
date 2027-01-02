package com.dizyx.nockerl.design.gallery

import androidx.activity.ComponentDialog
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.WindowInfo
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.IntSize
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlPhoto
import com.dizyx.nockerl.design.components.NockerlPhotoViewer
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProsePicture
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.components.rememberNockerlPhotoPlaces
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowDialog
import org.robolectric.shadows.ShadowInstrumentation

/** Pictures in formatted text: sizes, centering, user bubble width, viewer, Back, keyboard and screen reader. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h800dp-mdpi")
class ProsePictureTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a phone picture at 1280 by 800 is 256 by 560, in the middle, small keeps its size, wide fills the text`() {
        showInChat(content = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                NockerlMessage(from = AGENT, bubbleModifier = Modifier.testTag(BUBBLE)) {
                    NockerlProsePicture(solid(1163f, 2546f, Photos.color(0)), "Phone")
                }
                NockerlMessage(from = AGENT) {
                    NockerlProsePicture(solid(300f, 200f, Photos.color(1)), "Small")
                }
                NockerlMessage(from = AGENT, bubbleModifier = Modifier.testTag(WIDE_BUBBLE)) {
                    NockerlProsePicture(solid(1600f, 900f, Photos.color(2)), "Wide")
                }
            }
        }) {
            val bubble = onNodeWithTag(BUBBLE).fetchSemanticsNode().boundsInRoot
            val phone = onNodeWithContentDescription("Phone").fetchSemanticsNode().boundsInRoot
            assertEquals("phone width", 256f, phone.width, 1f)
            assertEquals("phone height", 560f, phone.height, 1f)
            val leftGap = phone.left - bubble.left
            val rightGap = bubble.right - phone.right
            assertEquals("centered in reply", leftGap, rightGap, 1.5f)

            val small = onNodeWithContentDescription("Small").fetchSemanticsNode().size
            assertEquals("small width", 300, small.width)
            assertEquals("small height", 200, small.height)

            val wideBubble = onNodeWithTag(WIDE_BUBBLE).fetchSemanticsNode().size
            val wide = onNodeWithContentDescription("Wide").fetchSemanticsNode().size
            // Bubble has 12dp padding on each side.
            assertEquals("wide fills text", (wideBubble.width - 24).toFloat(), wide.width.toFloat(), 1f)
            assertEquals("wide keeps proportions", wide.width * 900f / 1600f, wide.height.toFloat(), 1f)
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h970dp-mdpi")
    fun `a phone picture at 443 by 970 is 310 by 679, and follows when the window changes`() {
        var window by mutableStateOf<IntSize?>(null)
        showInChat(content = {
            val own = LocalWindowInfo.current
            val info =
                window?.let {
                    object : WindowInfo by own {
                        override val containerSize = it
                    }
                } ?: own
            CompositionLocalProvider(LocalWindowInfo provides info) {
                NockerlMessage(from = AGENT) {
                    NockerlProsePicture(solid(1163f, 2546f, Photos.color(0)), "Phone")
                }
            }
        }) {
            val closed = onNodeWithContentDescription("Phone").fetchSemanticsNode().boundsInRoot
            assertEquals("phone width", 310f, closed.width, 1f)
            assertEquals("phone height", 679f, closed.height, 1f)

            // Half of the screen (split-screen).
            window = IntSize(443, 485)
            waitForIdle()
            val half = onNodeWithContentDescription("Phone").fetchSemanticsNode().boundsInRoot
            assertEquals("split height", 485f * 0.7f, half.height, 1f)
            assertEquals("split width", half.height * 1163f / 2546f, half.width, 1f)

            // Unfolded Pixel 10 Fold.
            window = IntSize(852, 883)
            waitForIdle()
            val open = onNodeWithContentDescription("Phone").fetchSemanticsNode().boundsInRoot
            assertEquals("unfolded height", 883f * 0.7f, open.height, 1f)
            assertEquals("unfolded width", open.height * 1163f / 2546f, open.width, 1f)
        }
    }

    @Test
    fun `unknown size is 180 high and does not open`() {
        val unknown =
            object : Painter() {
                override val intrinsicSize = Size.Unspecified

                override fun DrawScope.onDraw() = Unit
            }
        showInChat(content = {
            NockerlMessage(from = AGENT) {
                NockerlProsePicture(unknown, "Still loading")
            }
        }) {
            val node = onNodeWithContentDescription("Still loading").fetchSemanticsNode()
            assertEquals(180f, node.boundsInRoot.height, 1f)
            onNodeWithContentDescription("Still loading").performClick()
            waitForIdle()
            assertEquals(1, windows())
        }
    }

    @Test
    fun `page density has no height limit`() {
        showInChat(content = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                NockerlMessage(from = AGENT, bubbleModifier = Modifier.testTag(BUBBLE)) {
                    NockerlProsePicture(
                        solid(1163f, 2546f, Photos.color(0)),
                        "On page",
                        style = nockerlProseStyle(NockerlProseDensity.PAGE),
                    )
                }
            }
        }) {
            val bubble = onNodeWithTag(BUBBLE).fetchSemanticsNode().size
            val pic = onNodeWithContentDescription("On page").fetchSemanticsNode().size
            // Fills text width (bubble width minus 24dp padding) and keeps full height well above 70 % of 800dp.
            assertEquals("page width", (bubble.width - 24).toFloat(), pic.width.toFloat(), 1f)
            assertTrue("uncapped height: ${pic.height}", pic.height > 1000)
        }
    }

    @Test
    fun `a user message is no wider than its words and its picture need, and re-centers when words grow`() {
        var words by mutableStateOf("Look:")
        showInChat(content = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                NockerlMessage(from = USER, bubbleModifier = Modifier.testTag(SHORT_USER)) {
                    Text(words)
                    NockerlProsePicture(solid(1163f, 2546f, Photos.color(0)), "User picture")
                }
            }
        }) {
            val beforeBubble = onNodeWithTag(SHORT_USER).fetchSemanticsNode().boundsInRoot
            val beforePic = onNodeWithContentDescription("User picture").fetchSemanticsNode().boundsInRoot
            // 256 picture + 24 horizontal padding, NOT 700 bubble max!
            assertEquals("short bubble fits picture", beforePic.width + 24f, beforeBubble.width, 2f)

            words = "Here it is. The beds stand at the top, and the weather below them."
            waitForIdle()
            val afterBubble = onNodeWithTag(SHORT_USER).fetchSemanticsNode().boundsInRoot
            val afterPic = onNodeWithContentDescription("User picture").fetchSemanticsNode().boundsInRoot
            assertTrue(
                "bubble grew for words: ${afterBubble.width}",
                afterBubble.width in (afterPic.width + 40f)..600f,
            )
            assertEquals(
                "centered again after words grow",
                afterPic.left - afterBubble.left,
                afterBubble.right - afterPic.right,
                1.5f,
            )
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-mdpi")
    fun `a tap opens the viewer out of its place, Back closes it, and keyboard focus comes back`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        showInChat(content = {
            NockerlMessage(from = AGENT) {
                NockerlProsePicture(solid(1163f, 2546f, Photos.color(0)), "Garden")
            }
        }) {
            val pic = onNodeWithContentDescription("Garden")
            val place = pic.fetchSemanticsNode().boundsInRoot
            mainClock.autoAdvance = false
            pic.performClick()
            val grows = List(50) { frame().run { large(0, place.center.y) } }.filterNotNull()
            assertEquals("begins at its left", place.left, grows.first().start, 25f)
            assertEquals("begins at its right", place.right, grows.first().endInclusive, 25f)
            assertEquals("ends full screen", 0f, grows.last().start, 2f)
            assertEquals("ends full width", 411f, grows.last().endInclusive, 2f)

            mainClock.autoAdvance = true
            runOnIdle { (ShadowDialog.getLatestDialog() as ComponentDialog).onBackPressedDispatcher.onBackPressed() }
            waitForIdle()
            assertEquals("Back closes viewer", 1, windows())

            // Keyboard Enter opens, Escape closes, and focus returns to the picture.
            pic.requestFocus()
            pic.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(2, windows())
            onNodeWithContentDescription("Close").performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(1, windows())
            pic.assertIsFocused()
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-mdpi")
    fun `several pictures in one text can share a viewer and go from one to the next`() {
        val one = solid(300f, 200f, Photos.color(0))
        val two = solid(300f, 200f, Photos.color(1))
        var shown by mutableStateOf<String?>(null)
        showInChat(content = {
            val places = rememberNockerlPhotoPlaces()
            val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
            val all =
                listOf(
                    NockerlPhoto("a", "First", 300, 200) {
                        Image(one, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
                    },
                    NockerlPhoto("b", "Second", 300, 200) {
                        Image(two, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
                    },
                )
            NockerlMessage(from = AGENT) {
                NockerlProsePicture(one, "First", style = prose, onOpen = { shown = "a" }, places = places, id = "a")
                NockerlProsePicture(two, "Second", style = prose, onOpen = { shown = "b" }, places = places, id = "b")
            }
            NockerlPhotoViewer(all, shown, onShow = { shown = it }, onDismiss = { shown = null }, places = places)
        }) {
            onNodeWithContentDescription("First").performClick()
            waitForIdle()
            assertEquals(2, windows())
            assertEquals("a", shown)
            onNodeWithContentDescription("The next photo").performClick()
            waitForIdle()
            assertEquals("b", shown)
            onNodeWithContentDescription("Close").performTouchInput { click() }
            waitForIdle()
            assertEquals(1, windows())
        }
    }

    @Test
    fun `a screen reader hears what it shows and that it can be opened`() {
        showInChat(content = {
            NockerlMessage(from = AGENT) {
                NockerlProsePicture(solid(300f, 200f, Photos.color(0)), "The garden screen")
                NockerlProsePicture(solid(300f, 200f, Photos.color(1)), "   ")
            }
        }) {
            val named = onNodeWithContentDescription("The garden screen").fetchSemanticsNode()
            assertEquals(Role.Button, named.config.getOrNull(SemanticsProperties.Role))
            assertEquals("Make it large", named.config.getOrNull(SemanticsActions.OnClick)?.label)

            val fallback = onNodeWithContentDescription("Picture").fetchSemanticsNode()
            assertEquals(Role.Button, fallback.config.getOrNull(SemanticsProperties.Role))
            assertTrue(hasClickAction().matches(fallback))
            assertFalse(named.id == fallback.id)
        }
    }

    private fun solid(
        width: Float,
        height: Float,
        color: Color,
    ): Painter =
        object : Painter() {
            override val intrinsicSize = Size(width, height)

            override fun DrawScope.onDraw() = drawRect(color)
        }

    private fun ComposeUiTest.large(
        index: Int,
        rowY: Float,
    ): ClosedFloatingPointRange<Float>? {
        if (windows() < 2) return null
        val picture = screen()
        return picture.photosAt(rowY)[index] ?: picture.photosAt(445f)[index]
    }

    private companion object {
        const val BUBBLE = "bubble"
        const val WIDE_BUBBLE = "wide-bubble"
        const val SHORT_USER = "short-user"
    }
}
