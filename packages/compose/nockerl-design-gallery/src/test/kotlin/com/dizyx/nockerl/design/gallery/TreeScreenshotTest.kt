package com.dizyx.nockerl.design.gallery

import android.provider.Settings
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlTree
import com.dizyx.nockerl.design.components.NockerlTreeNode
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of `NockerlTree` at 370 wide, on the card where it stands below a NockerlChanges. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-xxhdpi")
class TreeScreenshotTest(
    private val mode: ThemeMode,
) {
    /** A moving thing stands still in a picture. An endless animation would also keep the test from ever ending. */
    @Before
    fun host() {
        declareHostActivity()
        val settings = RuntimeEnvironment.getApplication().contentResolver
        Settings.Global.putFloat(settings, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }

    @Test
    fun `the files of a project, as the web's picture shows them`() =
        show(TreeFixtures.FILES, TreeFixtures.OPEN, "packages/garden.ts", "tree-files")

    @Test
    fun `a folder that loads, an empty one, folders in each other, and a long name`() =
        show(TreeFixtures.MORE, TreeFixtures.MORE_OPEN, null, "tree-more")

    /** One picture of the tree, with one row chosen. */
    private fun show(
        nodes: List<NockerlTreeNode>,
        open: Set<String>,
        chosen: String?,
        name: String,
    ) = runComposeUiTest {
        setContent {
            NockerlTheme(mode = mode) {
                NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
                    NockerlSurface(modifier = Modifier.padding(16.dp).width(370.dp)) {
                        Box(Modifier.padding(12.dp)) {
                            NockerlTree(
                                nodes = nodes,
                                expandedIds = open,
                                onToggleExpand = {},
                                contentDescription = "All files",
                                selectedId = chosen,
                            )
                        }
                    }
                }
            }
        }
        waitForIdle()
        onRoot().captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")
    }

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
