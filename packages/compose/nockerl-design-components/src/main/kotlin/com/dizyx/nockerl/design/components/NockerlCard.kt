package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlPanelRadius
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * A lifted card with a head and an optional foot, for an area of the screen that has a heading of its own.
 *
 * Uses 12dp panel corners ([NockerlPanelShape]), matching the web `NockerlCard` with a `title`. For a bare
 * lifted card without a head (16dp corners), use `com.dizyx.nockerl.design.tokens.NockerlCard`.
 *
 * The head holds an optional 32dp sunken [icon], a single-line [title] (cut off with an ellipsis when narrow),
 * an optional soft [count] badge right behind the title, a smaller muted [note] below it, optional trailing
 * [actions], and a rotating trailing chevron when [expandable]. When space is too narrow for the title beside
 * [actions], the actions wrap neatly onto a second row so the title stays legible.
 *
 * When [expandable], the whole head toggles the [content] and [foot] using [OpensBelow], while controls inside
 * [actions] remain independently tappable. For TalkBack, the expandable head merges into one button carrying
 * its Expanded/Collapsed state, and closed content is absent from the tree.
 *
 * When stretched taller in a grid beside a higher sibling, [foot] stays pinned to the bottom edge.
 *
 * @param title the heading of the card.
 * @param modifier outer modifier.
 * @param note optional smaller, muted line below [title].
 * @param icon optional informational sign shown in a 32dp round sunken well.
 * @param count optional number shown as a soft neutral [NockerlBadge] right behind [title].
 * @param actions optional trailing controls in the head.
 * @param foot optional bottom row, one step lighter (`cardSurface2`), with small muted text defaults.
 * @param flush removes the 16dp padding around [content] so rows, tables, or images reach the clipped card edges.
 * @param expandable makes the whole head open and close the card.
 * @param expanded controlled expansion state; when non-null, overrides internal state.
 * @param defaultExpanded initial expansion state when uncontrolled (defaults to `false`).
 * @param onExpandedChange called with the next expansion state when the head is tapped.
 * @param onClick makes the whole card tappable when non-null and not [expandable].
 * @param elevation drop-shadow rung (defaults to [NockerlElevation.Level2]).
 * @param content optional body content; pass `null` for a card with only a head (or head and foot).
 */
@Composable
fun NockerlCard(
    title: String,
    modifier: Modifier = Modifier,
    note: String? = null,
    icon: ImageVector? = null,
    count: Int? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
    foot: (@Composable RowScope.() -> Unit)? = null,
    flush: Boolean = false,
    expandable: Boolean = false,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    onClick: (() -> Unit)? = null,
    elevation: Dp = NockerlElevation.Level2,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    var ownOpen by rememberSaveable { mutableStateOf(defaultExpanded) }
    val isOpen = !expandable || (expanded ?: ownOpen)
    val place = rememberKeepsItsPlace()
    val opening = rememberOpening(isOpen)
    val hasPanel = content != null || foot != null

    val onToggle: () -> Unit = {
        place.willChange()
        val next = !isOpen
        if (expanded == null) ownOpen = next
        onExpandedChange?.invoke(next)
    }

    val cardSource = remember { MutableInteractionSource() }
    val cardClick = if (expandable) null else onClick
    val surfaceModifier =
        modifier
            .fillMaxWidth()
            .then(place.modifier)
            .semantics { isTraversalGroup = true }
            .nockerlHardShadow(elevation = elevation, shape = NockerlPanelShape)
            .then(if (cardClick != null) Modifier.ringForKeys(cardSource, corner = NockerlPanelRadius) else Modifier)
            .clip(NockerlPanelShape)
            .then(
                if (cardClick != null) {
                    Modifier.clickable(
                        interactionSource = cardSource,
                        indication = LocalIndication.current,
                        role = Role.Button,
                        onClick = cardClick,
                    )
                } else {
                    Modifier
                },
            ).background(color = colors.cardSurface1, shape = NockerlPanelShape)
            .border(CARD_BORDER, colors.cardHairline, NockerlPanelShape)
            .nockerlLitSurface(shape = NockerlPanelShape)
            .padding(CARD_BORDER)

    CompositionLocalProvider(
        LocalContentColor provides colors.onCard,
        LocalNockerlOnTriangles provides false,
        LocalInCardChrome provides null,
    ) {
        val canStretchPanel = !expandable || (isOpen && opening.shown == Int.MAX_VALUE)
        Layout(
            contents =
                listOf(
                    {
                        CardHeader(
                            title = title,
                            note = note,
                            icon = icon,
                            count = count,
                            actions = actions,
                            expandable = expandable,
                            isOpen = isOpen,
                            onToggle = onToggle,
                        )
                    },
                    {
                        if (hasPanel) {
                            if (expandable) {
                                OpensBelow(isOpen = isOpen, place = place, opening = opening) {
                                    CardPanel(content = content, foot = foot, flush = flush)
                                }
                            } else {
                                CardPanel(content = content, foot = foot, flush = flush)
                            }
                        }
                    },
                ),
            modifier = surfaceModifier,
            measurePolicy = remember(canStretchPanel) { CardOuterLayout(canStretchPanel) },
        )
    }
}

@Composable
private fun CardHeader(
    title: String,
    note: String?,
    icon: ImageVector?,
    count: Int?,
    actions: (@Composable RowScope.() -> Unit)?,
    expandable: Boolean,
    isOpen: Boolean,
    onToggle: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val chevronAngle by animateFloatAsState(
        targetValue = if (isOpen) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "nockerlCardChevron",
    )

    val headModifier =
        if (expandable) {
            Modifier
                .fillMaxWidth()
                .ringForKeys(source, corner = 0.dp)
                .clickable(
                    interactionSource = source,
                    indication = LocalIndication.current,
                    role = Role.Button,
                    onClick = onToggle,
                ).semantics {
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                }
        } else {
            Modifier.fillMaxWidth()
        }

    Layout(
        contents =
            listOf(
                {
                    if (icon != null) {
                        InsetIcon(
                            icon = icon,
                            contentDescription = null,
                            tone = NockerlInsetIconTone.NEUTRAL,
                            size = CARD_ICON_SIZE,
                        )
                    }
                },
                {
                    Text(
                        text = title,
                        style = MaterialTheme.typography.bodyMedium.withFullLines(),
                        fontWeight = NockerlLabelWeight,
                        color = colors.onCard,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.semantics { heading() },
                    )
                },
                {
                    if (count != null) {
                        NockerlBadge(
                            text = count.toString(),
                            tone = NockerlBadgeTone.NEUTRAL,
                            variant = NockerlBadgeVariant.SOFT,
                        )
                    }
                },
                {
                    if (note != null) {
                        Text(
                            text = note,
                            style = MaterialTheme.typography.bodySmall.withFullLines(),
                            color = colors.onCardMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                },
                {
                    if (actions != null) {
                        CardActionsRow(content = actions)
                    }
                },
                {
                    if (expandable) {
                        Icon(
                            imageVector = ThinChevronSign,
                            contentDescription = null,
                            tint = if (isOpen) colors.onCard else colors.onCardMuted,
                            modifier = Modifier.size(CARD_CHEVRON_SIZE).rotate(chevronAngle),
                        )
                    }
                },
            ),
        modifier = headModifier,
        measurePolicy = CardHeaderLayout,
    )
}

@Composable
private fun CardPanel(
    content: (@Composable ColumnScope.() -> Unit)?,
    foot: (@Composable RowScope.() -> Unit)?,
    flush: Boolean,
) {
    val colors = LocalNockerlColors.current
    Layout(
        contents =
            listOf(
                {
                    if (content != null) {
                        CompositionLocalProvider(
                            LocalTextStyle provides MaterialTheme.typography.bodyMedium.withFullLines(),
                        ) {
                            Column(
                                modifier =
                                    Modifier
                                        .fillMaxWidth()
                                        .then(if (flush) Modifier else Modifier.padding(Space.space4)),
                                content = content,
                            )
                        }
                    }
                },
                {
                    if (foot != null) {
                        CompositionLocalProvider(
                            LocalContentColor provides colors.onCardMuted,
                            LocalTextStyle provides MaterialTheme.typography.bodySmall.withFullLines(),
                            LocalInCardChrome provides LocalView.current,
                        ) {
                            Row(
                                modifier =
                                    Modifier
                                        .fillMaxWidth()
                                        .background(colors.cardSurface2)
                                        .then(
                                            if (content != null) {
                                                Modifier.line(colors.cardHairline, atTop = true)
                                            } else {
                                                Modifier
                                            },
                                        ).padding(horizontal = Space.space4, vertical = Space.space3),
                                horizontalArrangement = Arrangement.spacedBy(Space.space2, Alignment.End),
                                verticalAlignment = Alignment.CenterVertically,
                                content = foot,
                            )
                        }
                    }
                },
            ),
        modifier = Modifier.fillMaxWidth().line(colors.cardHairline, atTop = true).padding(top = CARD_BORDER),
        measurePolicy = CardPanelLayout,
    )
}

private val CARD_BORDER = 1.dp
private val CARD_ICON_SIZE = 32.dp
private val CARD_CHEVRON_SIZE = 18.dp
