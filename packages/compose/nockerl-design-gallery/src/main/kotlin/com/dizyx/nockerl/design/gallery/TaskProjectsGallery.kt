package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlTaskProjects

/** What there is to do in all projects, on a phone. The one in which something waits is open. */
@ShowkaseComposable(name = "Tasks of all projects", group = GROUP, heightDp = 800)
@Preview(heightDp = 800)
@Composable
fun GalleryTaskProjects() = Projects(firstOpen = null)

/** A wide card has all of a project in one row. */
@ShowkaseComposable(name = "Tasks of all projects 850dp", group = GROUP, widthDp = FOLDABLE, heightDp = 800)
@Preview(widthDp = FOLDABLE, heightDp = 800)
@Composable
fun GalleryTaskProjectsFoldable() = Projects(firstOpen = "greenhouse")

/** With larger letters, the signs grow along. */
@ShowkaseComposable(name = "Tasks of all projects · Large font", group = GROUP, heightDp = 960)
@Preview(heightDp = 960)
@Composable
fun GalleryTaskProjectsLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.5f)) {
        Projects(firstOpen = null)
    }

@Composable
private fun Projects(firstOpen: String?) =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        NockerlTaskProjects(
            label = "The tasks of all projects",
            projects = GardenTasks.all,
            modifier = Modifier.padding(16.dp),
            onOpen = { _, _ -> },
            onAll = {},
            firstOpen = firstOpen,
        )
    }
