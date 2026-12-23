package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlBadgeVariant
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlChip
import com.dizyx.nockerl.design.components.NockerlDatePicker
import com.dizyx.nockerl.design.components.NockerlExtendedFab
import com.dizyx.nockerl.design.components.NockerlFab
import com.dizyx.nockerl.design.components.NockerlFabAction
import com.dizyx.nockerl.design.components.NockerlFabMenu
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlIconButtonStyle
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlStep
import com.dizyx.nockerl.design.components.NockerlStepper
import com.dizyx.nockerl.design.components.NockerlTimePicker
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Text and icons on solid cyan use the palette's own `onAccent`. Every component with such a fill
 * is drawn here in the dark theme, and its real pixels are read. In the light theme that color is
 * white, which is all over a light screen, so there the pictures of the gallery have to show it.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class InkOnCyanTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `every component puts onAccent on solid cyan`() {
        val wrong = mutableListOf<String>()
        for ((place, content) in PLACES) {
            show(ThemeMode.DARK, content) { colors, _ ->
                val shown = screenshot().colors()
                if (colors.accentPrimary.toArgb() !in shown) wrong += "$place: no cyan"
                if (colors.onAccent.toArgb() !in shown) wrong += "$place: no onAccent"
                if (NEAR_WHITE in shown) wrong += "$place: near-white"
            }
        }
        assertEquals(emptyList<String>(), wrong)
    }

    @Test
    fun `the theme gives onAccent to Material's own components`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            show(mode, {}) { colors, scheme ->
                val cyan = colors.accentPrimary to colors.onAccent
                assertEquals("primary, $mode", cyan, scheme.primary to scheme.onPrimary)
                assertEquals("secondary, $mode", cyan, scheme.secondary to scheme.onSecondary)
            }
        }
    }

    private fun show(
        mode: ThemeMode,
        content: @Composable () -> Unit,
        then: ComposeUiTest.(NockerlColors, ColorScheme) -> Unit,
    ) = runComposeUiTest {
        lateinit var colors: NockerlColors
        lateinit var scheme: ColorScheme
        setContent {
            NockerlTheme(mode = mode) {
                colors = LocalNockerlColors.current
                scheme = MaterialTheme.colorScheme
                Box(modifier = Modifier.background(colors.canvas)) { content() }
            }
        }
        waitForIdle()
        then(colors, scheme)
    }

    private fun Bitmap.colors(): Set<Int> {
        val pixels = IntArray(width * height)
        getPixels(pixels, 0, width, 0, 0, width, height)
        return pixels.toSet()
    }

    private companion object {
        /** What a fill without an ink of its own gets. Nothing else in these pictures has this color. */
        val NEAR_WHITE = Color(0xFFF7F7F7).toArgb()

        val PLACES: Map<String, @Composable () -> Unit> =
            mapOf(
                "button" to { NockerlButton(text = "Save", onClick = {}) },
                "round FAB" to { NockerlFab(icon = Icons.Filled.Add, contentDescription = "Add", onClick = {}) },
                "extended FAB" to { NockerlExtendedFab(text = "New", onClick = {}, icon = Icons.Filled.Add) },
                "FAB menu" to {
                    NockerlFabMenu(
                        icon = Icons.Filled.Add,
                        contentDescription = "Add",
                        actions = listOf(NockerlFabAction(Icons.Filled.Add, "New session") {}),
                        expanded = true,
                        onExpandedChange = {},
                    )
                },
                "mic button" to { NockerlChatInput(value = "", onValueChange = {}, onSend = {}, onMic = {}) },
                "send button" to { NockerlChatInput(value = "Hello", onValueChange = {}, onSend = {}, onMic = {}) },
                "selected chip" to { NockerlChip(text = "Sessions", onClick = {}, selected = true) },
                "segmented control" to {
                    NockerlSegmented(options = listOf("List", "Grid"), selected = "List", onSelect = {}, label = { it })
                },
                "stepper, done" to { NockerlStepper(steps = listOf(NockerlStep("Connect")), current = 1) },
                "stepper, current" to { NockerlStepper(steps = listOf(NockerlStep("Connect")), current = 0) },
                "solid info badge" to {
                    NockerlBadge(text = "Draft", tone = NockerlBadgeTone.INFO, variant = NockerlBadgeVariant.SOLID)
                },
                "count badge" to { NockerlBadge(count = 3, tone = NockerlBadgeTone.ACCENT) },
                "round icon button" to {
                    NockerlIconButton(
                        icon = Icons.Filled.Add,
                        contentDescription = "Add",
                        onClick = {},
                        style = NockerlIconButtonStyle.FILLED_CIRCLE,
                    )
                },
                "date picker" to { NockerlDatePicker(selectedDateMillis = 1_749_945_600_000L, onDateSelected = {}) },
                "time picker" to {
                    NockerlTimePicker(hour = 9, minute = 30, onTimeSelected = { _, _ -> }, is24Hour = true)
                },
            )
    }
}
