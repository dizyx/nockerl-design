package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors

/** "Before" and "After", above the two halves. A screen reader says the words as they are written here. */
@Composable
internal fun Heads(
    heads: DiffBlock.Heads,
    view: DiffView,
) = DisableSelection {
    val colors = LocalNockerlColors.current
    val sizes = view.size.sizes
    Row(
        modifier =
            Modifier
                .height(heads.height.inDp())
                .background(colors.onCard.copy(alpha = HEAD_WASH))
                .drawBehind {
                    divider(view.grid, colors)
                    val line = sizes.line.toFloat()
                    drawRect(colors.cardHairline, Offset(0f, size.height - line), Size(size.width, line))
                }.padding(bottom = sizes.line.inDp()),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        for (word in listOf("Before", "After")) {
            Text(
                text = word.uppercase(),
                modifier =
                    Modifier
                        .weight(1f)
                        .padding(horizontal = view.head.side)
                        .clearAndSetSemantics { text = AnnotatedString(word) },
                style = sizes.small.style,
                color = colors.onCardMuted,
            )
        }
    }
}

/**
 * What is folded up in this place, a note, or where in the file the next lines are.
 *
 * @param onOpen makes it a button, with a sign in front of its words.
 */
@Composable
internal fun Band(
    band: DiffBlock.Band,
    view: DiffView,
    onOpen: (() -> Unit)? = null,
) = DisableSelection {
    val colors = LocalNockerlColors.current
    val button =
        if (onOpen == null) {
            Modifier
        } else {
            Modifier
                .clickable(role = Role.Button, onClick = onOpen)
                .semantics { stateDescription = "Collapsed" }
        }
    val isPlace = band.where != null
    val wash = if (isPlace) colors.accentPrimary.copy(alpha = PLACE_WASH) else colors.onCard.copy(alpha = BAND_WASH)
    Box(
        modifier =
            Modifier
                .fillMaxWidth()
                .height(band.height.inDp())
                .background(wash)
                .drawBehind { edges(band, colors) }
                .then(button)
                .padding(top = band.above.inDp(), bottom = band.below.inDp())
                .padding(horizontal = view.head.side),
        contentAlignment = Alignment.CenterStart,
    ) {
        if (band.words != null) BandWords(band.words, view.head, hasSign = onOpen != null)
        if (band.where != null) {
            Text(
                text = band.where.text,
                modifier = Modifier.clearAndSetSemantics { contentDescription = band.where.said },
                style = view.size.sizes.small.style,
                // The pure cyan is hard to read on its own wash in the light theme.
                color = colors.accentPrimary.copy(alpha = PLACE_INK).compositeOver(colors.onCard),
            )
        }
    }
}

/** A thin line above and below a band, where it has one. */
private fun DrawScope.edges(
    band: DiffBlock.Band,
    colors: NockerlColors,
) {
    val (above, below) = band.above.toFloat() to band.below.toFloat()
    drawRect(colors.cardHairline, Offset.Zero, Size(size.width, above))
    drawRect(colors.cardHairline, Offset(0f, size.height - below), Size(size.width, below))
}

@Composable
private fun BandWords(
    words: String,
    head: CodeHead,
    hasSign: Boolean,
) {
    val colors = LocalNockerlColors.current
    Row(horizontalArrangement = Arrangement.spacedBy(IN_BAND), verticalAlignment = Alignment.CenterVertically) {
        if (hasSign) {
            Icon(
                imageVector = UnfoldSign,
                contentDescription = null,
                modifier = Modifier.size(FOLD.grownWith(12.sp)),
                tint = colors.onCardMuted,
            )
        }
        Text(text = words, style = bandStyle(head), color = colors.onCard)
    }
}

/** Behind the words of a band. */
private const val BAND_WASH = 0.05f

/** Behind "Before" and "After". */
private const val HEAD_WASH = 0.04f

/** How much of the cyan is behind the words that say where some lines are, and how much is in them. */
private const val PLACE_WASH = 0.08f
private const val PLACE_INK = 0.85f
