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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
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
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.Space

/**
 * Quiet trigger for [NockerlSelect]: only the chosen words, their muted note, and a small arrow, matching a small
 * ghost [NockerlButton] in height, padding, type, and feedback while giving a finger 48dp without inflating its line.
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
    val touches = remember { MutableInteractionSource() }
    val style = NockerlControlTextStyle.copy(fontSize = 12.sp)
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
                            style = style,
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
                                style = style,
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
            measurePolicy = QuietSelectLayout,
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
private object QuietSelectLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val label = parts[0].single()
        val note = parts[1].singleOrNull()
        val arrow = parts[2].single()

        val padX = QUIET_PAD_X.roundToPx()
        val padY = QUIET_PAD_Y.roundToPx()
        val gap = QUIET_GAP.roundToPx()
        val minH = NockerlButtonSize.SM.height.roundToPx()

        arrow.fit(width.without(2 * padX))
        val avail = width.without(2 * padX + gap + arrow.width)

        var showNote = false
        val contentW: Int
        if (note == null) {
            label.fit(avail)
            contentW = label.width + gap + arrow.width
        } else {
            val labelWant = label.wanted
            val noteWant = note.wanted
            when {
                avail == Constraints.Infinity || labelWant + gap + noteWant <= avail -> {
                    label.fit(labelWant)
                    note.fit(noteWant)
                    showNote = true
                    contentW = label.width + gap + note.width + gap + arrow.width
                }
                labelWant + gap < avail -> {
                    label.fit(labelWant)
                    note.fit(avail - label.width - gap)
                    showNote = true
                    contentW = label.width + gap + note.width + gap + arrow.width
                }
                else -> {
                    label.fit(avail)
                    contentW = label.width + gap + arrow.width
                }
            }
        }

        val innerH = maxOf(label.height, if (showNote) note!!.height else 0, arrow.height)
        val totalH = maxOf(minH, 2 * padY + innerH)
        val totalW = if (width == Constraints.Infinity) 2 * padX + contentW else minOf(width, 2 * padX + contentW)

        label.at(padX, (totalH - label.height) / 2)
        if (showNote) {
            val noteX = padX + label.width + gap
            note!!.at(noteX, (totalH - note.height) / 2)
            arrow.at(noteX + note.width + gap, (totalH - arrow.height) / 2)
        } else {
            arrow.at(padX + label.width + gap, (totalH - arrow.height) / 2)
        }
        return IntSize(totalW, totalH)
    }
}

private val QUIET_PAD_X = Space.space3
private val QUIET_PAD_Y = Space.space1
private val QUIET_GAP = Space.space2
private val QUIET_ARROW = 12.dp
private val QUIET_TOUCH = 48.dp
