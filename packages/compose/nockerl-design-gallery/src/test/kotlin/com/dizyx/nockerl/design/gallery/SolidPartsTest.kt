package com.dizyx.nockerl.design.gallery

import android.provider.Settings
import com.airbnb.android.showkase.models.Showkase
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Every page of the gallery, as if it stood on the triangles. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h4000dp-mdpi")
class SolidPartsTest {
    /** An endless animation would keep the test from ever ending. */
    @Before
    fun turnAnimationsOff() {
        val settings = RuntimeEnvironment.getApplication().contentResolver
        Settings.Global.putFloat(settings, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }

    @Test
    fun `whatever is solid tells the parts in it that they do not stand on the triangles`() {
        val wrong = mutableListOf<String>()
        for (page in Showkase.getMetadata().componentList) {
            for (area in forgetful { page.component() }) wrong += "${page.componentName}: $area"
        }
        assertEquals(emptyList<String>(), wrong)
    }
}
