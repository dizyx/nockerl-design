package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.requiredSizeIn
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.Space

/** True inside [NockerlListItem]'s trailing slot so a quiet select's arrow aligns flush with other ends. */
internal val LocalInListItemEnd = staticCompositionLocalOf { false }

/**
 * Quiet trigger for [NockerlSelect]: only the chosen words (14/20 light), their muted note (12/16 on the same
 * baseline), and a 16dp arrow (drawn 8dp wide), 32dp high with a 48dp touch target that does not inflate its line.
 */
@Composable
internal fun SelectQuietField(
    label: String,
    look: SelectLook,
    placing: MenuPlacing,
    modifier: Modifier,
    onOpen: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val inRowEnd = LocalInListItemEnd.current
    val touches = remember { MutableInteractionSource() }
    val nameStyle = MaterialTheme.typography.bodyMedium.withFullLines()
    val noteStyle = MaterialTheme.typography.bodySmall.withFullLines()
    val ink =
        when {
            !look.enabled -> colors.onCanvas.copy(alpha = DISABLED_ALPHA)
            look.chosen != null -> colors.onCanvas
            else -> colors.onCardMuted
        }
    val muted = if (look.enabled) colors.onCardMuted else colors.onCardMuted.copy(alpha = DISABLED_ALPHA)

    Box {
        Layout(
            contents =
                listOf(
                    {
                        Text(
                            text = look.chosen?.label ?: look.placeholder,
                            style = nameStyle,
                            color = ink,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.semantics { hideFromAccessibility() },
                        )
                    },
                    {
                        look.chosen?.note?.let { note ->
                            Text(
                                text = note,
                                style = noteStyle,
                                color = muted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.semantics { hideFromAccessibility() },
                            )
                        }
                    },
                    { SelectQuietArrow(look = look, tint = muted) },
                ),
            modifier =
                Modifier
                    .ringForKeys(touches, corner = NockerlButtonRadius)
                    .clip(NockerlControlShape)
                    .indication(touches, if (look.canOpen) LocalIndication.current else null),
            measurePolicy = if (inRowEnd) QuietSelectRowEndLayout else QuietSelectLayout,
        )
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .requiredSizeIn(minWidth = QUIET_TOUCH, minHeight = QUIET_TOUCH)
                    .then(modifier)
                    .pointerInput(placing) {
                        awaitPointerEventScope {
                            while (true) {
                                val touch = awaitPointerEvent(PointerEventPass.Initial).changes.first()
                                if (touch.pressed) placing.isByKey = false
                            }
                        }
                    }.semantics {
                        contentDescription = look.said(label)
                        if (look.isLoading) progressBarRangeInfo = ProgressBarRangeInfo.Indeterminate
                        if (!look.canOpen) disabled()
                    }.clickable(
                        interactionSource = touches,
                        indication = null,
                        enabled = look.enabled,
                        role = Role.DropdownList,
                        onClick = onOpen,
                    ),
        )
    }
}

@Composable
private fun SelectQuietArrow(
    look: SelectLook,
    tint: Color,
) {
    val turn by animateFloatAsState(targetValue = if (look.isOpen) 180f else 0f, label = "nockerlSelectQuietChevron")
    if (look.isLoading) {
        Box(modifier = Modifier.size(QUIET_ARROW), contentAlignment = Alignment.Center) {
            NockerlSpinner(Modifier.clearAndSetSemantics {}, size = NockerlSpinnerSize.SM, track = true)
        }
    } else {
        Icon(
            imageVector = ChevronSign,
            contentDescription = null,
            modifier = Modifier.size(QUIET_ARROW).rotate(turn),
            tint = tint,
        )
    }
}

/**
 * Lays out label, optional note, and arrow at their natural width up to the available room. When room runs out, the
 * note shrinks and ellipsizes first; once no room remains for the note, it drops out and the label ellipsizes.
 */
private object QuietSelectLayout : BaseQuietSelectLayout(trimEnd = false)

private object QuietSelectRowEndLayout : BaseQuietSelectLayout(trimEnd = true)

private open class BaseQuietSelectLayout(
    private val trimEnd: Boolean,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val label = parts[0].single()
        val note = parts[1].singleOrNull()
        val arrow = parts[2].single()

        val padStart = QUIET_PAD_X.roundToPx()
        val padEnd = (if (trimEnd) QUIET_PAD_X - QUIET_END_TRIM else QUIET_PAD_X).roundToPx()
        val padXTotal = padStart + padEnd
        val padY = QUIET_PAD_Y.roundToPx()
        val noteGap = QUIET_NOTE_GAP.roundToPx()
        val arrowGap = QUIET_ARROW_GAP.roundToPx()
        val minH = NockerlButtonSize.SM.height.roundToPx()

        arrow.fit(width.without(padXTotal))
        val avail = width.without(padXTotal + arrowGap + arrow.width)

        var showNote = false
        val contentW: Int
        if (note == null) {
            label.fit(avail)
            contentW = label.width + arrowGap + arrow.width
        } else {
            val labelWant = label.wanted
            val noteWant = note.wanted
            when {
                avail == Constraints.Infinity || labelWant + noteGap + noteWant <= avail -> {
                    label.fit(labelWant)
                    note.fit(noteWant)
                    showNote = true
                    contentW = label.width + noteGap + note.width + arrowGap + arrow.width
                }
                labelWant + noteGap < avail -> {
                    label.fit(labelWant)
                    note.fit(avail - label.width - noteGap)
                    showNote = true
                    contentW = label.width + noteGap + note.width + arrowGap + arrow.width
                }
                else -> {
                    label.fit(avail)
                    contentW = label.width + arrowGap + arrow.width
                }
            }
        }

        val innerH = maxOf(label.height, if (showNote) note!!.height else 0, arrow.height)
        val totalH = maxOf(minH, 2 * padY + innerH)
        val totalW = if (width == Constraints.Infinity) padXTotal + contentW else minOf(width, padXTotal + contentW)

        val labelY = (totalH - label.height) / 2
        label.at(padStart, labelY)
        if (showNote) {
            val noteX = padStart + label.width + noteGap
            val noteY =
                if (label.feet != null && note!!.feet != null) {
                    labelY + label.feet!! - note.feet!!
                } else {
                    (totalH - note!!.height) / 2
                }
            note.at(noteX, noteY)
            arrow.at(noteX + note.width + arrowGap, (totalH - arrow.height) / 2)
        } else {
            arrow.at(padStart + label.width + arrowGap, (totalH - arrow.height) / 2)
        }
        return IntSize(totalW, totalH)
    }
}

private val QUIET_PAD_X = Space.space3
private val QUIET_END_TRIM = Space.space2
private val QUIET_PAD_Y = Space.space1
private val QUIET_NOTE_GAP = Space.space2
private val QUIET_ARROW_GAP = 6.dp
private val QUIET_ARROW = 16.dp
private val QUIET_TOUCH = 48.dp
