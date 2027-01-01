package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlChangedFile
import com.dizyx.nockerl.design.components.NockerlChangedFileState
import com.dizyx.nockerl.design.components.NockerlChanges
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlPane
import com.dizyx.nockerl.design.tokens.NockerlSurface

/** Gallery scenes for [NockerlChanges]: while one is being written, with many files, with larger letters, and in panes. */

@ShowkaseComposable(name = "Changes · Being written", group = GROUP)
@Preview
@Composable
fun GalleryChangesWriting() =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        NockerlSurface(modifier = Modifier.padding(16.dp)) {
            Box(Modifier.padding(12.dp)) {
                NockerlChanges(files = GardenChanges.writing, open = "pictures/pump.png", onOpen = { _, _ -> })
            }
        }
    }

@ShowkaseComposable(name = "Changes · Being written 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChangesWritingFoldable() = GalleryChangesWriting()

@ShowkaseComposable(name = "Changes · Many files", group = GROUP, heightDp = 720)
@Preview(heightDp = 720)
@Composable
fun GalleryChangesMany() =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        NockerlSurface(modifier = Modifier.padding(16.dp)) {
            Box(Modifier.padding(12.dp)) {
                NockerlChanges(files = GardenChanges.sixty, onOpen = { _, _ -> })
            }
        }
    }

@ShowkaseComposable(name = "Changes · Large font", group = GROUP, heightDp = 800)
@Preview(heightDp = 800)
@Composable
fun GalleryChangesLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.3f)) {
        GalleryChangesWriting()
    }

@ShowkaseComposable(name = "Changes · In panes 1280dp", group = GROUP, widthDp = TABLET, heightDp = 640)
@Preview(widthDp = TABLET, heightDp = 640)
@Composable
fun GalleryChangesPanes() =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        Row(Modifier.padding(20.dp), horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            ChangesPane(Modifier.weight(1f)) {
                NockerlChanges(files = GardenChanges.writing, onOpen = { _, _ -> })
            }
            ChangesPane(Modifier.weight(1f)) {
                NockerlChanges(files = GardenChanges.sixty, onOpen = { _, _ -> })
            }
            ChangesPane(Modifier.weight(1f)) {
                NockerlChanges(
                    files = listOf(GardenChanges.first) + GardenChanges.rest.take(2),
                    open = GardenChanges.first.path,
                    onOpen = { _, _ -> },
                )
            }
        }
    }

@Composable
private fun ChangesPane(
    modifier: Modifier,
    content: @Composable () -> Unit,
) = NockerlPane(
    pages = GreenhouseTools.filter { it.id == "files" },
    open = "files",
    modifier = modifier,
    onDismiss = {},
) { _, _ ->
    // Whatever stands in a pane scrolls by itself.
    Box(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp)) { content() }
}

internal object GardenChanges {
    val first = NockerlChangedFile("packages/garden/src/pump/wheel.ts", added = 124, removed = 31)
    val rest =
        listOf(
            NockerlChangedFile(
                "packages/garden/src/pump/the-seal-below-the-wheel-and-the-ring-below-that.ts",
                added = 96,
                state = NockerlChangedFileState.NEW,
            ),
            NockerlChangedFile(
                "packages/garden/src/main/kotlin/com/example/garden/pump/Lid.kt",
                removed = 58,
                state = NockerlChangedFileState.GONE,
            ),
            NockerlChangedFile("src/valve.ts", from = "src/tap.ts", added = 2),
            NockerlChangedFile("pictures/pump.png"),
            NockerlChangedFile("notes/pump.md", added = 48, removed = 9),
        )
    val writing = listOf(first.copy(isWriting = true)) + rest
    private val ends = listOf("ts", "tsx", "css", "md", "kt", "json", "swift")
    val sixty =
        List(60) { i ->
            NockerlChangedFile(
                "packages/beds/src/bed-${60 - i}.${ends[i % 7]}",
                added = 1 + ((i * i * 7) % 211),
                removed = (i * 13) % 40,
            )
        }

    val beforeCode =
        """
        import { liters, type Pump } from './pump';

        /** How fast the wheel has to turn. */
        export function turns(pump: Pump, wanted: number): number {
          const perTurn = pump.liters;
          return Math.ceil(wanted / perTurn);
        }

        export const stop = (pump: Pump): void => pump.close();

        /** Nobody hears it at night. */
        export const night = { from: 22, to: 6 };

        export function isNight(hour: number): boolean {
          return hour >= night.from || hour < night.to;
        }
        """.trimIndent()

    val afterCode =
        """
        import { liters, type Pump } from './pump';

        /** How fast the wheel has to turn, in turns for each minute. */
        export function turns(pump: Pump, wanted: number): number {
          if (wanted <= 0) return 0; // nobody wants any water
          const perTurn = pump.liters * (1 - pump.loss);
          return Math.min(pump.fastest, Math.ceil(wanted / perTurn));
        }

        export const stop = (pump: Pump): void => pump.close();

        /** Nobody hears it at night. */
        export const night = { from: 22, to: 6 };

        export function isNight(hour: number): boolean {
          return hour >= night.from || hour < night.to;
        }
        """.trimIndent()
}
