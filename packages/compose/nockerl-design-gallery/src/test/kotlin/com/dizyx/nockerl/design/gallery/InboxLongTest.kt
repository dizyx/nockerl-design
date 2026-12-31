package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Composer
import androidx.compose.runtime.CompositionTracer
import androidx.compose.runtime.InternalComposeTracingApi
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.performSemanticsAction
import com.dizyx.nockerl.design.components.NockerlInboxFlag
import com.dizyx.nockerl.design.components.NockerlInboxState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** An inbox with many rows, and rows with many words. */
@OptIn(ExperimentalTestApi::class, InternalComposeTracingApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class InboxLongTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `of three hundred rows only the one is drawn again that has changed`() {
        val drawn = mutableListOf<String>()
        val app = InboxApp((1..300).joinToString(" ") { "*r$it" })
        app.shown {
            Composer.setTracer(
                object : CompositionTracer {
                    override fun isTraceInProgress() = true

                    override fun traceEventStart(
                        key: Int,
                        dirty1: Int,
                        dirty2: Int,
                        info: String,
                    ) {
                        drawn += info.substringBefore(" (").substringAfterLast('.')
                    }

                    override fun traceEventEnd() = Unit
                },
            )
            app.change("r3") { it.copy(state = NockerlInboxState.READ) }
            waitForIdle()
            assertEquals("$drawn", 1, drawn.count { it == "InboxRow" })
            assertTrue("The r3", rowsSaid()[2].startsWith("The r3"))
        }
    }

    @Test
    fun `a name may have as many letters as it wants, and any sign in it`() {
        val name = "🏔 " + "Half a meter of snow lies on the path to the lake. ".repeat(4) + "x".repeat(200)
        for ((wide, letters) in listOf(443 to 1f, 360 to 1.3f, 320 to 2f)) {
            val app = InboxApp("*wood *snow -map")
            app.change("wood") {
                it.copy(name = "$name The wood", flag = NockerlInboxFlag.URGENT, from = name, fresh = "120 new")
            }
            app.shown(wide = wide, high = 900, fontScale = letters) {
                val closed = onNode(row("wood")).fetchSemanticsNode().size
                assertEquals("it is as wide as the others", wide - 24, closed.width)
                assertTrue("all of its lines have room: $closed", closed.height > 400 * letters)
                onNode(row("wood")).performSemanticsAction(SemanticsActions.OnClick)
                waitForIdle()
                assertTrue("open it is higher", onNode(row("wood")).fetchSemanticsNode().size.height > closed.height)
            }
        }
    }
}
