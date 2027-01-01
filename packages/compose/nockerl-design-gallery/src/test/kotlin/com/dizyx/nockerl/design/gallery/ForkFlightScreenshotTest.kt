package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Captures one frame from the middle of the fork flight (x around 0.45) at 443dp and 852dp in dark and light.
 * The resting open Fork panel scenes live in [SessionPanelGallery].
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h640dp-hdpi")
class ForkFlightScreenshotTest(
    private val mode: ThemeMode,
    private val width: Int,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `mid-flight frame at x around 0_45`() {
        val high = if (width < 600) 640 else 520
        val orient = if (width > high) "land" else "port"
        RuntimeEnvironment.setQualifiers("+w${width}dp-h${high}dp-$orient-hdpi")

        runComposeUiTest {
            val base = withLeft(0.71f).take(3)
            var sessions by mutableStateOf(base)
            var panelOpen by mutableStateOf(true)
            setContent {
                NockerlTheme(mode = mode) {
                    NockerlFacetedBackground(animate = false, modifier = Modifier.fillMaxSize().testTag(PICTURE)) {
                        Box(
                            modifier =
                                Modifier.fillMaxWidth().padding(
                                    horizontal = Space.space3,
                                    vertical = Space.space5,
                                ),
                            contentAlignment = Alignment.TopCenter,
                        ) {
                            NockerlSessionChipsBar(
                                sessions = sessions,
                                open = "pm",
                                onOpen = {},
                                title = "Greenhouse",
                                onTitle = {},
                                onAdd = {},
                                onHold = {},
                                panelAbout = if (panelOpen) "pm" else null,
                                onPanelClose = { panelOpen = false },
                                panel =
                                    if (panelOpen) {
                                        { SampleForkPanel(isWide = width >= 600) }
                                    } else {
                                        null
                                    },
                            )
                        }
                    }
                }
            }
            waitForIdle()
            // Ensure the open panel and rows are recorded before triggering the flight.
            screenshot()

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                sessions =
                    base.take(2) +
                    listOf(
                        NockerlSession(
                            "fork-south",
                            "South Ridge",
                            NockerlSessionState.WORKS,
                            context = 0.31f,
                            from = "south",
                        ),
                        NockerlSession(
                            "fork-east",
                            "East Fence",
                            NockerlSessionState.WORKS,
                            context = 0.31f,
                            from = "east",
                        ),
                    ) +
                    base.drop(2)
                panelOpen = false
            }
            // Step 11 frames (~160ms into the 95/0.95 spring -> x around 0.45).
            repeat(11) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            onNodeWithTag(PICTURE).captureRoboImage(
                "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/sessionpanel-fork-flight-${width}dp.png",
            )
        }
    }

    companion object {
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}, {1}dp")
        fun cases(): List<Array<Any>> =
            listOf(ThemeMode.DARK, ThemeMode.LIGHT).flatMap { mode ->
                listOf(443, 852).map { width -> arrayOf<Any>(mode, width) }
            }
    }
}
