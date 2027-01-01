package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A card of a [NockerlWidgetGrid] held above the others while they make room. At rest, it is in the gallery. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class WidgetGridScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a card held above the others`() {
        RuntimeEnvironment.setQualifiers("w443dp-h970dp-hdpi")
        val items =
            listOf(
                Triple("Errors", SQUARE, WidgetSent.MARKS),
                Triple("Services", TALL, WidgetSent.SERVICES),
                Triple("Servers", SQUARE, WidgetSent.LOAD),
                Triple("Traffic", WIDE, WidgetSent.DAYS),
                Triple("Log", LARGE, WidgetSent.LOG),
            )
        showInChat(mode, 1.5f, content = {
            Box(Modifier.size(443.dp, 860.dp).testTag(PICTURE)) {
                WidgetCards {
                    NockerlWidgetGrid(
                        widgets = items.map { (name, shape, _) -> NockerlWidgetGridItem(name, name, shape) },
                        onOrder = {},
                        onRemove = {},
                        onAdd = {},
                    ) { id, _ ->
                        val (_, _, json) = items.single { it.first == id }
                        NockerlWidget(
                            title = id,
                            value = if (id == "Errors") "3" else null,
                            says = if (id == "Errors") "today" else null,
                            state = if (id == "Errors") FAILED else null,
                            body = nockerlWidgetBody(json),
                            sign = ::widgetSign,
                        )
                    }
                }
            }
        }) {
            val dp = density.density
            val from = Offset(110f, 110f) * dp
            val to = Offset(270f, 200f) * dp
            mainClock.autoAdvance = false
            onRoot().performTouchInput { down(from) }
            repeat(30) {
                mainClock.advanceTimeBy(16L)
                waitForIdle()
            }
            onRoot().performTouchInput {
                for (step in 1..10) moveTo(from + (to - from) * (step / 10f))
            }
            repeat(35) {
                mainClock.advanceTimeBy(16L)
                waitForIdle()
            }
            onNodeWithTag(PICTURE).captureRoboImage(
                "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/widgetgrid-held-443dp.png",
            )
        }
    }

    companion object {
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun cases(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
