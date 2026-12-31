package com.dizyx.nockerl.design.components

import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles

/**
 * One small card of a page with many: a title, the number that counts, and what stands in it. A tap anywhere on it opens
 * what it shows.
 *
 * What stands in it is plain data, the [body], so a server can say it. Or it is [content] of the app, such as a
 * [NockerlWidgetRows]. With a height, all of the room below the number is for that. Without one, the card is as high as
 * what is in it.
 *
 * As long as there is no [value], no [body] and no [content], nothing is known yet. While it loads, there are quiet lines
 * then, and when it could not load, it says so. As soon as something is known, that stays there. When it could not load
 * later, one line says from when the old number is.
 *
 * ```
 * NockerlWidget(
 *     title = "Services",
 *     modifier = Modifier.size(203.dp),
 *     body = NockerlWidgetBody.Rows(
 *         listOf(NockerlWidgetRow("web", "Website", state = NockerlWidgetState.DONE, end = "5 hours")),
 *     ),
 * )
 * ```
 *
 * @param title what it is called, such as "Errors".
 * @param modifier for the card.
 * @param value the number that counts, large below the title: "3", or "68 %". It is never cut off.
 * @param says what the number means, small beside it, such as "today".
 * @param about one quiet line above what stands in it, such as "The last 30 days".
 * @param state what the number means: with [FAILED][NockerlWidgetState.FAILED] a red x stands in front of it, and with
 *   [WAITS][NockerlWidgetState.WAITS] a yellow hand. The other two have no sign, and neither has a 0.
 * @param body what stands in it, as plain data. [nockerlWidgetBody] reads it out of what a server has sent.
 * @param sign makes a sign out of a word of the [body], such as "rocket". For a word that it does not know, it returns
 *   nothing, and then there is no room for one either.
 * @param picture loads a picture of the [body]. It gets the whole room, and should fill it from its upper edge on. It is
 *   only asked for the ones that have room.
 * @param isLoading the app is asking.
 * @param hasFailed the app has no answer.
 * @param asOf when the old number was true, such as "6:40 PM". It stands there with [hasFailed].
 * @param onRetry called with "Try again". Without it, there is no button.
 * @param onOpen makes the whole card a button, and is called without an `id` then. With a [body], everything in a list is a
 *   button, too, and that gives its `id`.
 * @param canOpen whether something leads somewhere, by the same `id`, and by none for the whole card. What does not is no
 *   button.
 * @param content what stands in it, in place of a [body]. It gets all of the height that is left.
 */
@Composable
fun NockerlWidget(
    title: String,
    modifier: Modifier = Modifier,
    value: String? = null,
    says: String? = null,
    about: String? = null,
    state: NockerlWidgetState? = null,
    body: NockerlWidgetBody? = null,
    sign: (word: String) -> NockerlWidgetSign? = { null },
    picture: (@Composable (src: String) -> Unit)? = null,
    isLoading: Boolean = false,
    hasFailed: Boolean = false,
    asOf: String? = null,
    onRetry: (() -> Unit)? = null,
    onOpen: ((id: String?) -> Unit)? = null,
    canOpen: (id: String?) -> Boolean = { true },
    content: (@Composable () -> Unit)? = null,
) {
    val head =
        WidgetHead(
            title = title,
            value = value,
            says = says,
            about = about,
            state = state,
            isLoading = isLoading,
            hasFailed = hasFailed,
            asOf = asOf,
            hasMore = body != null || content != null,
        )
    val inside: (@Composable () -> Unit)? =
        when {
            head.isWrong -> {
                { CouldNotLoad(isLoading, onRetry) }
            }
            head.isQuiet -> {
                { StillQuiet() }
            }
            body != null -> {
                { WidgetBody(body, title, picture, onOpen, canOpen) }
            }
            else -> content
        }
    val opens = onOpen?.takeIf { canOpen(null) }?.let { open -> { open(null) } }
    val touches = remember { MutableInteractionSource() }
    val colors = LocalNockerlColors.current
    val isOnPhone = LocalWidgetIsOnPhone.current
    Layout(
        contents =
            listOf(
                { Spacer(Modifier.saysAndOpens(head.said, touches, opens)) },
                { OneLine(title, colors.onCard, widgetTitle()) },
                { head.mark?.let { NumberSign(it) } },
                { head.number?.let { Text(it, Unsaid, colors.onCard, style = largeNumber()) } },
                { head.says?.let { OneLine(it, colors.onCardMuted, widgetWords()) } },
                { head.line?.let { OneLine(it, colors.onCardMuted, quietWords()) } },
                {
                    if (inside != null) {
                        Box(Modifier.semantics { isTraversalGroup = true }, propagateMinConstraints = true) {
                            CompositionLocalProvider(
                                LocalContentColor provides colors.onCard,
                                LocalNockerlOnTriangles provides false,
                                LocalWidgetSigns provides sign,
                                content = inside,
                            )
                        }
                    }
                },
            ),
        modifier =
            modifier
                .getsSmaller(touches, by = CARD_SHRINKS)
                .widgetGround()
                .semantics { isTraversalGroup = true }
                .then(if (opens == null) Modifier else Modifier.tapsAnywhere(touches, opens)),
        measurePolicy =
            remember(opens == null, content == null, isOnPhone) {
                WidgetCardLayout(opens != null, isOurs = content == null, isOnPhone)
            },
    )
}

/** So much smaller is a card under a finger. */
internal const val CARD_SHRINKS = 0.015f
