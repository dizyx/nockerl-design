package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.semantics.clearAndSetSemantics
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
 * In a [NockerlWidgetGrid], a card whose item has `grows` becomes larger with a tap and shows [largeBody]. While [largeBody]
 * is still empty, the card grows with its small [body] and fades the large one in as soon as it arrives.
 *
 * As long as there is no [value], no [body], no [largeBody] and no [content], nothing is known yet. While it loads, there
 * are quiet lines then, and when it could not load, it says so. As soon as something is known, that stays there. When it
 * could not load later, one line says from when the old number is.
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
 * @param largeBody what stands in it in a [NockerlWidgetGrid] after somebody has made it larger: up to four bodies below
 *   each other, each with an optional heading. [nockerlWidgetLargeBody] reads them out of JSON. As long as this is empty,
 *   the small [body] stays there.
 * @param sign makes a sign out of a word of the [body], such as "rocket". For a word that it does not know, it returns
 *   nothing, and then there is no room for one either.
 * @param picture loads a picture of the [body]. It gets the whole room, and should fill it from its upper edge on. It is
 *   only asked for the ones that have room.
 * @param isLoading the app is asking.
 * @param hasFailed the app has no answer.
 * @param asOf when the old number was true, such as "6:40 PM". It stands there with [hasFailed].
 * @param onRetry called with "Try again". Without it, there is no button.
 * @param onOpen makes the whole card a button, unless it grows, and is called without an `id` then. With a [body],
 *   everything in a list is a button, too, and that gives its `id`.
 * @param canOpen whether something leads somewhere, by the same `id`, and by none for the whole card. What does not is no
 *   button.
 * @param isExternal whether a row of a [body] or [largeBody] leads to another website, by the `id` that the server has sent.
 *   A row without an `id`, or one that [canOpen] refuses, gets no sign.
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
    largeBody: List<NockerlWidgetLargeBody> = emptyList(),
    sign: (word: String) -> NockerlWidgetSign? = { null },
    picture: (@Composable (src: String) -> Unit)? = null,
    isLoading: Boolean = false,
    hasFailed: Boolean = false,
    asOf: String? = null,
    onRetry: (() -> Unit)? = null,
    onOpen: ((id: String?) -> Unit)? = null,
    canOpen: (id: String?) -> Boolean = { true },
    isExternal: ((id: String) -> Boolean)? = null,
    content: (@Composable () -> Unit)? = null,
) {
    val place = LocalWidgetPlace.current
    val isLarge = place?.isLarge
    val canGrow = isLarge != null
    val grown = isLarge == true
    val large = remember(grown, largeBody) { if (grown) largeBody.take(MAX_LARGE_BODIES) else emptyList() }
    val bodies =
        remember(body, large) {
            when {
                large.isNotEmpty() -> large
                body != null -> listOf(NockerlWidgetLargeBody(body))
                else -> emptyList()
            }
        }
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
            hasMore = bodies.isNotEmpty() || content != null,
        )
    val isOnPhone = LocalWidgetIsOnPhone.current
    val side = widgetSidePadding(isOnPhone)
    val low = widgetLowPadding(isOnPhone)
    val hasHeadBelowTitle = head.number != null || head.line != null
    val scrollState = rememberSaveable(grown, saver = ScrollState.Saver) { ScrollState(0) }
    val rowOpening = remember(grown) { if (grown) WidgetRowOpening() else null }

    val glide = remember(canGrow) { if (canGrow) CardGlide() else null }
    var reducedMotion by remember { mutableStateOf(false) }
    if (glide != null) {
        LaunchedEffect(glide) {
            reducedMotion = (coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f) == 0f
            glide.live()
        }
        val look =
            when {
                !grown -> "small"
                large.isNotEmpty() || body == null -> "large"
                else -> "larger, with the small body"
            }
        glide.switchTo(look, grown, bodies, hasHeadBelowTitle, scrollState.value, reducedMotion)
    }

    val insideBleeds = grown && !head.isWrong && !head.isQuiet
    val inside: (@Composable () -> Unit)? =
        when {
            head.isWrong -> {
                { CouldNotLoad(isLoading, onRetry) }
            }
            head.isQuiet -> {
                { StillQuiet() }
            }
            bodies.isNotEmpty() -> {
                {
                    WidgetBodies(
                        bodies = bodies,
                        title = title,
                        side = side,
                        low = low,
                        hasHeadBelowTitle = hasHeadBelowTitle,
                        scrollState = scrollState,
                        picture = picture,
                        onOpen = onOpen,
                        canOpen = canOpen,
                        isExternal = isExternal,
                        rowOpening = rowOpening,
                    )
                }
            }
            content != null -> {
                {
                    if (grown) {
                        WidgetScroll(
                            title = title,
                            side = side,
                            low = low,
                            scrollState = scrollState,
                            isHeading = listOf(false),
                            maxHeightOf = listOf(null),
                            rowOpening = rowOpening,
                            content = content,
                        )
                    } else {
                        content()
                    }
                }
            }
            else -> null
        }

    val opensWhole = if (canGrow) !grown else onOpen != null && canOpen(null)
    val headAction: (() -> Unit)? =
        when {
            canGrow -> place.changes
            opensWhole -> {
                { onOpen?.invoke(null) }
            }
            else -> null
        }
    val touches = remember { MutableInteractionSource() }
    val isHovered by touches.collectIsHoveredAsState()
    val headFocus = place?.headFocus ?: remember { FocusRequester() }
    val colors = LocalNockerlColors.current
    val showArrows = canGrow && (grown || isHovered)
    val ghosts = glide?.outgoing.orEmpty()

    val shrinkOnPress =
        if (opensWhole) {
            val isPressed by touches.collectIsPressedAsState()
            val touch = animateFloatAsState(if (isPressed) 1f else 0f, ROW_FEELS, label = "widgetTouch")
            Modifier.graphicsLayer {
                val factor = if (place?.isHeldNow() == true) 1f else 1f - CARD_SHRINKS * touch.value
                scaleX = factor
                scaleY = factor
            }
        } else {
            Modifier
        }

    val escape =
        if (grown) {
            Modifier.onKeyEvent { event ->
                if (event.type == KeyEventType.KeyDown && event.key == Key.Escape) {
                    headFocus.requestFocus()
                    place.changes()
                    true
                } else {
                    false
                }
            }
        } else {
            Modifier
        }

    Box(
        modifier =
            modifier
                .then(shrinkOnPress)
                .widgetGround(place)
                .then(if (canGrow && !grown) Modifier.hoverable(touches) else Modifier)
                .then(escape)
                .semantics { isTraversalGroup = true }
                .then(if (opensWhole && headAction != null) Modifier.tapsAnywhere(touches, headAction) else Modifier),
        propagateMinConstraints = true,
    ) {
        val innerModifier =
            (place?.ofContent ?: Modifier)
                .then(
                    if (glide != null) {
                        Modifier
                            .onPlaced { glide.root = it }
                            .drawWithContent {
                                glide.ensurePaired()
                                drawContent()
                            }
                    } else {
                        Modifier
                    },
                )
        CompositionLocalProvider(
            LocalCardGlide provides glide,
            LocalWidgetSigns provides sign,
            LocalContentColor provides colors.onCard,
            LocalNockerlOnTriangles provides false,
        ) {
            Layout(
                contents =
                    listOf(
                        { Spacer(Modifier.saysAndOpens(head.said, touches, headAction, isLarge, headFocus, place)) },
                        { OneLine(title, colors.onCard, widgetTitle()) },
                        { head.mark?.let { NumberSign(it) } },
                        { head.number?.let { Text(it, Unsaid, colors.onCard, style = largeNumber()) } },
                        { head.says?.let { OneLine(it, colors.onCardMuted, widgetWords()) } },
                        { head.line?.let { OneLine(it, colors.onCardMuted, quietWords()) } },
                        {
                            if (inside != null) {
                                key(glide?.liveLayer?.id ?: 0) {
                                    CompositionLocalProvider(
                                        LocalGlideLayer provides glide?.liveLayer,
                                        LocalWidgetIsLarge provides grown,
                                        LocalWidgetRowOpening provides rowOpening,
                                        LocalChartAlreadySeen provides
                                            (glide?.isGliding == true || LocalChartAlreadySeen.current),
                                    ) {
                                        Box(
                                            Modifier.semantics { isTraversalGroup = true },
                                            propagateMinConstraints = true,
                                            content = { inside() },
                                        )
                                    }
                                }
                            }
                        },
                        {
                            if (canGrow) {
                                WidgetArrows(isLarge = grown, shown = showArrows)
                            }
                        },
                        {
                            for (old in ghosts) {
                                key(old.id) {
                                    CompositionLocalProvider(
                                        LocalGlideLayer provides old,
                                        LocalWidgetIsLarge provides old.isLarge,
                                        LocalChartAlreadySeen provides true,
                                    ) {
                                        val frozenScroll = remember(old.id) { ScrollState(old.scrollOffset) }
                                        Box(Modifier.clearAndSetSemantics {}, propagateMinConstraints = true) {
                                            if (old.bodies.isNotEmpty()) {
                                                WidgetBodies(
                                                    bodies = old.bodies,
                                                    title = title,
                                                    side = side,
                                                    low = low,
                                                    hasHeadBelowTitle = old.hasHeadBelowTitle,
                                                    scrollState = frozenScroll,
                                                    picture = picture,
                                                    onOpen = null,
                                                    canOpen = { false },
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        },
                    ),
                modifier = innerModifier,
                measurePolicy =
                    remember(opensWhole, grown, showArrows, insideBleeds, content == null, isOnPhone, ghosts) {
                        WidgetCardLayout(
                            opensWhole = opensWhole,
                            headOpens = canGrow && grown,
                            reserveArrows = showArrows,
                            insideBleeds = insideBleeds,
                            isOurs = content == null,
                            isOnPhone = isOnPhone,
                            ghosts = ghosts,
                            onBodyPlaced =
                                glide?.let { g ->
                                    { bodySize, bodyTop ->
                                        g.liveBodySize = bodySize
                                        g.liveBodyTop = bodyTop
                                    }
                                },
                            onHeadBottom = place?.let { p -> { bottom -> p.setHeadBottom(bottom) } },
                        )
                    },
            )
        }
    }
}

/** So much smaller is a card under a finger. */
internal const val CARD_SHRINKS = 0.015f

/** So many bodies stand below each other in a large card at most. */
private const val MAX_LARGE_BODIES = 4
