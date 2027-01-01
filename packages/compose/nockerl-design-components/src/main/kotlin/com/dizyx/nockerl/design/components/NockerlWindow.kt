package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.RowScope
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlSize

/**
 * A **window** for something longer than a question: a form, a task to look at, a list to choose from. With much room it
 * stands in the middle, and on a phone it comes from below, where somebody can pull it down again. A question with two
 * answers is a [NockerlDialog], and the settings of something are a [NockerlBottomSheet].
 *
 * ```kotlin
 * if (isOpen) {
 *     NockerlWindow(
 *         onDismissRequest = { isOpen = false },
 *         title = "New task",
 *         confirmLabel = "Create task",
 *         onConfirm = { create(name) },
 *         confirmEnabled = name.isNotBlank(),
 *     ) {
 *         NockerlTextField(name, { name = it }, label = "Name")
 *     }
 * }
 * ```
 *
 * **It is open as long as it is there,** and it moves on its way out, too, however the app closes it. When the app leaves
 * it open after [onDismissRequest], it goes back to its place.
 *
 * **What somebody has typed belongs to the app,** and not into the window. Then whoever pulls it down by accident and
 * opens it again finds his words.
 *
 * **The place of the window is all that changes when a phone is unfolded.** Everything in it stays, and so does the
 * keyboard. It stands right above that, and the field in use is always in view.
 *
 * @param onDismissRequest called when somebody wants to close it: with the x, with [dismissLabel], with "Back" or Escape,
 *   with a tap beside it, or on a phone by pulling it down at its head.
 * @param title what it is about. A screen reader says it when the window opens.
 * @param modifier outer modifier for the window itself.
 * @param confirmLabel the words on the main button. Without them there are no buttons, for something that somebody only
 *   looks at.
 * @param onConfirm called when somebody says yes: with the main button, or with Enter on a keyboard. In a field with
 *   several lines that is Ctrl and Enter.
 * @param confirmEnabled whether somebody can say yes already.
 * @param isLoading shows a ring on the main button, and nobody can press it twice. The window can still be closed.
 * @param dismissLabel the words on the other button. `null` leaves it out.
 * @param size how wide it is in the middle. On a phone it is always as wide as the screen.
 * @param actions what somebody can do with the thing in it, like an "Edit". It stands beside the title, and on a phone
 *   below one that needs the room.
 * @param content what is in it, one thing 12dp below the other. When it has no room, it scrolls.
 */
@Composable
fun NockerlWindow(
    onDismissRequest: () -> Unit,
    title: String,
    modifier: Modifier = Modifier,
    confirmLabel: String? = null,
    onConfirm: () -> Unit = {},
    confirmEnabled: Boolean = true,
    isLoading: Boolean = false,
    dismissLabel: String? = "Cancel",
    size: NockerlWindowSize = NockerlWindowSize.MD,
    actions: (@Composable RowScope.() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val isBelow = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.width < WIDE_WINDOW.dp.toPx() }
    val canConfirm = confirmEnabled && !isLoading
    val pull = rememberWindowPull()
    AboveTheApp(
        onDismiss = onDismissRequest,
        isLightBelow = isBelow && colors.cardSurface1.luminance() > 0.5f,
        // The system darkens the page, and only with black. The dark gray of a light page is a little less of that.
        dim = colors.scrim.run { alpha * (1 - red) },
        goes =
            when {
                !isBelow -> R.style.NockerlWindowGoes
                // It goes on from there, and does not stop when the finger lets go of it.
                pull.isDown -> R.style.NockerlWindowGoesOn
                else -> R.style.NockerlWindowGoesDown
            },
    ) {
        WindowStage(
            title = title,
            isBelow = isBelow,
            pull = pull,
            wide = size.wide,
            onDismiss = onDismissRequest,
            onEnter = onConfirm.takeIf { confirmLabel != null && canConfirm },
            modifier = modifier,
            actions = actions,
            foot =
                confirmLabel?.let {
                    {
                        if (dismissLabel != null) {
                            NockerlButton(dismissLabel, onDismissRequest, variant = NockerlButtonVariant.GHOST)
                        }
                        NockerlButton(
                            text = confirmLabel,
                            onClick = onConfirm,
                            variant = NockerlButtonVariant.TERTIARY,
                            enabled = canConfirm,
                            leadingContent = if (isLoading) ({ Loads() }) else null,
                        )
                    }
                },
            content = content,
        )
    }
}

@Composable
private fun Loads() = NockerlSpinner(size = NockerlSpinnerSize.XS, color = LocalContentColor.current)

/** How wide a [NockerlWindow] is in the middle of a wide screen. */
enum class NockerlWindowSize(
    internal val wide: Dp,
) {
    /** 512dp, for a form. */
    MD(NockerlSize.windowMd),

    /** 768dp, for something to look at. */
    LG(NockerlSize.windowLg),
}
