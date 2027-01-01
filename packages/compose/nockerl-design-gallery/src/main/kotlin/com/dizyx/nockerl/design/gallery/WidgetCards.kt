package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.components.NockerlProduct
import com.dizyx.nockerl.design.components.NockerlProductMark
import com.dizyx.nockerl.design.components.NockerlWidgetSign
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard

/** Four squares beside each other, each as wide as one of two on a phone. */
internal const val FOUR_CARDS = 880

/** A page with cards at fixed places. */
@Composable
internal fun WidgetCards(content: @Composable () -> Unit) =
    Box(Modifier.fillMaxSize().background(LocalNockerlColors.current.canvas).padding(16.dp)) { content() }

/** From the column [x] and the row [y] on, so many squares [wide] and [high]. */
internal fun Modifier.squares(
    x: Int,
    y: Int,
    wide: Int = 1,
    high: Int = 1,
): Modifier = offset((x * EACH).dp, (y * EACH).dp).size((wide * EACH - BETWEEN).dp, (high * EACH - BETWEEN).dp)

/** One of them, as it looks on a phone. */
@Composable
internal fun WidgetCard(
    x: Int,
    y: Int,
    title: String,
    number: String? = null,
    about: String? = null,
    wide: Int = 1,
    high: Int = 1,
    content: @Composable () -> Unit,
) {
    val colors = LocalNockerlColors.current
    NockerlCard(Modifier.squares(x, y, wide, high)) {
        Column(Modifier.fillMaxSize().padding(start = 16.dp, top = 14.dp, end = 16.dp, bottom = 12.dp)) {
            Text(title, color = colors.onCard, style = letters(size = 16, high = 20, FontWeight.Light))
            number?.let {
                Text(
                    it,
                    color = colors.onCard,
                    style = letters(size = 32, high = 36, FontWeight.ExtraLight),
                )
            }
            about?.let {
                Text(
                    it,
                    color = colors.onCardMuted,
                    style = letters(size = 13, high = 18, FontWeight.Normal),
                )
            }
            Box(Modifier.weight(1f), propagateMinConstraints = true) { content() }
        }
    }
}

@Composable
private fun letters(
    size: Int,
    high: Int,
    weight: FontWeight,
): TextStyle = MaterialTheme.typography.bodyMedium.copy(fontSize = size.sp, lineHeight = high.sp, fontWeight = weight)

private const val EACH = 215
private const val BETWEEN = 12

/** What stands in front of a row, or above a column. */
internal object WidgetSigns {
    val design = mark(NockerlProduct.DESIGN)
    val voice = mark(NockerlProduct.VOICE)

    val key =
        icon(
            "M2.6 17.4A2 2 0 0 0 2 18.8V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1" +
                "a1 1 0 0 1 1-1h.2a2 2 0 0 0 1.4-.6l.8-.8a6.5 6.5 0 1 0-4-4zM16.5 7.5h.01",
        )
    val load =
        icon(
            "M12 20v2m0-20v2m5 16v2m0-20v2M2 12h2m-2 5h2M2 7h2m16 5h2m-2 5h2M20 7h2M7 20v2M7 2v2" +
                "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" +
                "m3 4h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z",
        )
    val memory =
        icon(
            "M6 19v-3m4 3v-3m4 3v-3m4 3v-3M8 11V9m8 2V9m-4 2V9M2 15h20" +
                "M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1.1a2 2 0 0 0 0 3.8V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5.1" +
                "a2 2 0 0 0 0-3.8Z",
        )
    val warmth = icon("M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z")

    private fun mark(product: NockerlProduct) =
        NockerlWidgetSign.Picture { NockerlProductMark(product, size = 22.dp, contentDescription = null) }

    private fun icon(path: String) = NockerlWidgetSign.Icon(drawing(path, thick = 1.5f))
}

/** How much there was on each of the last fourteen days. */
internal object WidgetDays {
    val shop = listOf(31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52)
    val site = listOf(4, 2, 1, 6, 9, 14, 22, 31, 47, 38, 52, 61, 44, 57)
    val app = listOf(0, 0, 0, 0, 12, 40, 0, 0, 0, 3, 0, 0, 0, 0)
}
