package com.dizyx.nockerl.design.gallery

import android.provider.Settings
import androidx.compose.ui.semantics.SemanticsConfiguration
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import com.airbnb.android.showkase.models.Showkase
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Somebody who cannot see the screen hears that something can be tapped, and also what kind of thing it is. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w850dp-h1600dp-mdpi")
class RolesTest {
    @Before
    fun host() {
        declareHostActivity()
        // An animation without an end would keep a page from ever being ready.
        val settings = RuntimeEnvironment.getApplication().contentResolver
        Settings.Global.putFloat(settings, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }

    @Test
    fun `whatever can be tapped says what it is, on every page of the gallery`() {
        val unclear = mutableListOf<String>()
        for (page in Showkase.getMetadata().componentList) {
            showInChat(content = page.component) {
                val all = onAllNodes(hasClickAction()).fetchSemanticsNodes().map { it.config }
                unclear += all.filterNot { it.saysWhatItIs() }.map { "${page.componentName}: ${it.words()}" }
            }
        }
        assertEquals(emptyList<String>(), unclear)
    }

    /** A field, a choice and a link say it in another way than a button. */
    private fun SemanticsConfiguration.saysWhatItIs(): Boolean =
        listOf(
            SemanticsProperties.Role,
            SemanticsProperties.EditableText,
            SemanticsProperties.Selected,
            SemanticsProperties.LinkTestMarker,
        ).any { it in this }

    private fun SemanticsConfiguration.words(): String {
        val names = getOrNull(SemanticsProperties.ContentDescription).orEmpty()
        return (names + getOrNull(SemanticsProperties.Text).orEmpty()).joinToString().ifEmpty { "without a name" }
    }
}
