package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals

/**
 * Each of the [parts] is as high as it has said before it was there.
 *
 * @param takesAll all of the room is for the part. Without it, a row first asks how wide it wants to be.
 */
@OptIn(ExperimentalTestApi::class)
internal fun asked(
    parts: Map<String, @Composable () -> Unit>,
    vararg fontScales: Float,
    takesAll: Boolean = false,
) {
    val wrong = mutableListOf<String>()
    for ((name, part) in parts) {
        for (fontScale in fontScales) {
            showInChat(density = 2.625f, fontScale = fontScale, content = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Beside(Modifier.testTag("alone"), takesAll, part)
                    Beside(Modifier.height(IntrinsicSize.Min).testTag("asked"), takesAll, part)
                }
            }) {
                val (alone, asked) = listOf("alone", "asked").map { onNodeWithTag(it).fetchSemanticsNode().size }
                if (alone != asked) wrong += "$name, letters $fontScale times as large: $alone, but it said $asked"
            }
        }
    }
    assertEquals(emptyList<String>(), wrong)
}

/** The [part] beside something that is as high as the row. */
@Composable
internal fun Beside(
    modifier: Modifier,
    takesAll: Boolean,
    part: @Composable () -> Unit,
) = Row(modifier) {
    Box(Modifier.width(2.dp).fillMaxHeight())
    Box(if (takesAll) Modifier.weight(1f) else Modifier) { part() }
}
