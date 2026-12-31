package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalMinimumInteractiveComponentSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.takeOrElse
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlCardShape
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * **One of several,** where somebody should see all of them at once. For more than five, take a [NockerlSelect]. For two
 * or three short words that change what one sees, a [NockerlSegmented].
 *
 * The whole row counts, also the words, and a finger can hit at least 48dp. A screen reader says which one is chosen and
 * how many there are.
 *
 * @param T what an option is in the app.
 * @param label what there is to choose. It stands above the options.
 * @param options what there is to choose from, in this order.
 * @param selected the chosen one, or `null` as long as nobody has chosen.
 * @param onSelect called with the one that somebody chooses.
 * @param optionLabel the words of an option.
 * @param modifier outer modifier.
 * @param optionDescription a smaller line below them that explains it.
 * @param optionEnabled `false` for an option that everybody sees and nobody can choose.
 * @param variant [NockerlRadioVariant.CARD] puts each option into a card of its own, and [NockerlRadioVariant.TILE] into a
 *   small tile that says something about it.
 * @param orientation [NockerlRadioOrientation.HORIZONTAL] puts the options beside each other. Tiles always stand like that.
 * @param size how large the circles are.
 * @param invalid for a group in which somebody has to choose. The circles turn red, and "Select an option to continue"
 *   stands below.
 * @param enabled when `false`, nobody can choose anything.
 * @param optionTile what a tile says about its option: how much of it is gone, for example, or why nobody can choose it. The
 *   other two forms leave it out.
 * @param showLabel with `false` only a screen reader hears the [label], because the page has a heading for it already.
 */
@Composable
fun <T> NockerlRadioGroup(
    label: String,
    options: List<T>,
    selected: T?,
    onSelect: (T) -> Unit,
    optionLabel: (T) -> String,
    modifier: Modifier = Modifier,
    optionDescription: (T) -> String? = { null },
    optionEnabled: (T) -> Boolean = { true },
    variant: NockerlRadioVariant = NockerlRadioVariant.LIST,
    orientation: NockerlRadioOrientation = NockerlRadioOrientation.VERTICAL,
    size: NockerlRadioSize = NockerlRadioSize.MD,
    invalid: Boolean = false,
    enabled: Boolean = true,
    optionTile: (T) -> NockerlRadioTile = { NockerlRadioTile() },
    showLabel: Boolean = true,
) {
    val isCard = variant == NockerlRadioVariant.CARD
    val isTile = variant == NockerlRadioVariant.TILE
    val option = @Composable { one: T, place: Modifier ->
        RadioOption(
            words = optionLabel(one),
            description = optionDescription(one),
            look = RadioLook(one == selected, enabled && optionEnabled(one), invalid, size),
            onSelect = { onSelect(one) },
            isCard = isCard,
            modifier = place,
        )
    }
    // A row is as high as a finger needs it. When its words are smaller than that, it has enough room around them.
    val beside =
        when {
            isCard -> Space.space3
            isTile -> Space.space2
            options.any { optionDescription(it) != null } -> ROW
            else -> 0.dp
        }
    Column(modifier = modifier) {
        if (showLabel) {
            RadioLabel(label, invalid)
            Spacer(modifier = Modifier.height(beside))
        }
        val group = if (showLabel) Modifier else Modifier.semantics { contentDescription = label }
        when {
            isTile ->
                RadioTiles(options, group) { one, noteBeside ->
                    val tile = optionTile(one)
                    val canBeChosen = enabled && optionEnabled(one) && tile.disabledBecause == null
                    val look = RadioLook(one == selected, canBeChosen, invalid, size)
                    RadioTile(
                        optionLabel(one),
                        optionDescription(one),
                        tile,
                        look,
                        noteBeside,
                        onSelect = { onSelect(one) },
                    )
                }

            orientation == NockerlRadioOrientation.VERTICAL ->
                Column(
                    modifier = group.selectableGroup(),
                    verticalArrangement = Arrangement.spacedBy(if (isCard) Space.space3 else 0.dp),
                ) { for (one in options) option(one, if (isCard) Modifier.fillMaxWidth() else Modifier) }

            isCard -> {
                val least = LEAST_CARD.grownWith(14.sp)
                Layout(
                    contents = listOf { for (one in options) option(one, Modifier) },
                    modifier = group.selectableGroup(),
                    measurePolicy = remember(least) { BesideEachOther(least, Space.space3) },
                )
            }

            else ->
                Box(modifier = group.selectableGroup()) {
                    InRows(Beside) { for (one in options) option(one, Modifier) }
                }
        }
        if (invalid) {
            Spacer(modifier = Modifier.height(beside))
            RadioError()
        }
    }
}

/** How a [NockerlRadioGroup] shows its options. */
enum class NockerlRadioVariant {
    /** Circles with words. */
    LIST,

    /** Each option in a card of its own, for a choice that matters. */
    CARD,

    /**
     * Two or three small tiles beside each other, and each one says something about its option: how much of it is gone, what
     * runs there, or why nobody can choose it. That stands in its [NockerlRadioTile].
     */
    TILE,
}

/** How the options of a [NockerlRadioGroup] stand. */
enum class NockerlRadioOrientation {
    /** Below each other. */
    VERTICAL,

    /** Beside each other. In a list, what has no room goes into the next row. */
    HORIZONTAL,
}

/** How large the circles of a [NockerlRadioGroup] are. */
enum class NockerlRadioSize(
    internal val circle: Dp,
    internal val dot: Dp,
) {
    /** 16dp, with smaller words. */
    SM(16.dp, 6.dp),

    /** 20dp. */
    MD(20.dp, 8.dp),
}

/** What decides how an option looks. */
internal data class RadioLook(
    val isChosen: Boolean,
    val isEnabled: Boolean,
    val isInvalid: Boolean,
    val size: NockerlRadioSize,
)

@Composable
private fun RadioLabel(
    label: String,
    isInvalid: Boolean,
) {
    val colors = LocalNockerlColors.current
    Row {
        val style =
            MaterialTheme.typography.bodySmall
                .copy(lineHeight = 20.sp)
                .withFullLines()
        Text(text = label, style = style, fontWeight = NockerlLabelWeight, color = colors.onCard)
        if (isInvalid) {
            val star = Modifier.padding(start = Space.space1).clearAndSetSemantics {}
            Text(text = "*", modifier = star, style = style, color = colors.onCardError)
        }
    }
}

@Composable
private fun RadioError() {
    val colors = LocalNockerlColors.current
    Row(
        modifier =
            Modifier.semantics(mergeDescendants = true) {
                liveRegion = LiveRegionMode.Polite
                error(ERROR)
            },
        horizontalArrangement = Arrangement.spacedBy(Space.space1),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val style = MaterialTheme.typography.bodySmall
        val size = 12.dp.grownWith(style.fontSize)
        Icon(CrossSign, contentDescription = null, Modifier.size(size), tint = colors.statusError)
        Text(text = ERROR, style = style, color = colors.onCardError)
    }
}

/** One option: a circle, and the words beside it. All of it is one button. */
@Composable
private fun RadioOption(
    words: String,
    description: String?,
    look: RadioLook,
    onSelect: () -> Unit,
    isCard: Boolean,
    modifier: Modifier,
) {
    val source = remember { MutableInteractionSource() }
    val finger = LocalMinimumInteractiveComponentSize.current.takeOrElse { 0.dp }
    Row(
        modifier =
            modifier
                .alpha(if (look.isEnabled || look.isChosen && !isCard) 1f else PALE)
                .then(if (isCard) Modifier.radioCard(look, source) else Modifier)
                .selectable(
                    selected = look.isChosen,
                    interactionSource = source,
                    // The circle shows where the finger is.
                    indication = null,
                    enabled = look.isEnabled,
                    role = Role.RadioButton,
                    onClick = onSelect,
                ).heightIn(min = finger)
                .then(if (isCard) Modifier.padding(CARD) else Modifier.padding(vertical = ROW)),
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
        verticalAlignment = if (description == null && !isCard) Alignment.CenterVertically else Alignment.Top,
    ) {
        Circle(look, source, hasRing = !isCard)
        RadioWords(words, description, look)
    }
}

@Composable
private fun RadioWords(
    words: String,
    description: String?,
    look: RadioLook,
) {
    val colors = LocalNockerlColors.current
    val type = MaterialTheme.typography
    val style: TextStyle = (if (look.size == NockerlRadioSize.SM) type.bodySmall else type.bodyMedium).withFullLines()
    Column(verticalArrangement = Arrangement.spacedBy(Space.space05)) {
        Text(
            text = words,
            style = style,
            fontWeight = NockerlLabelWeight,
            color = if (look.isEnabled) colors.onCard else colors.onCardMuted,
        )
        if (description != null) {
            Text(text = description, style = type.bodySmall.withFullLines(), color = colors.onCardMuted)
        }
    }
}

/** An empty circle is sunken. The chosen one is cyan, and a dot grows in its middle. */
@Composable
private fun Circle(
    look: RadioLook,
    source: InteractionSource,
    hasRing: Boolean,
) {
    val colors = LocalNockerlColors.current
    val size = look.size
    val cyan by animateFloatAsState(if (look.isChosen) 1f else 0f, FADE, label = "ring")
    val gradient = Brush.verticalGradient(listOf(colors.accentPrimaryHi, colors.accentPrimary))
    val dot by animateFloatAsState(if (look.isChosen) 1f else 0f, GROW, label = "dot")
    Box(
        modifier =
            Modifier
                .size(size.circle)
                .then(if (hasRing) Modifier.ringForKeys(source, corner = size.circle / 2) else Modifier)
                .lightUnderFinger(source),
        contentAlignment = Alignment.Center,
    ) {
        val edge = if (look.isInvalid && !look.isChosen) colors.statusError else colors.divider
        Spacer(modifier = Modifier.matchParentSize().background(colors.cardSurface3, CircleShape))
        Spacer(modifier = Modifier.matchParentSize().graphicsLayer { alpha = 1f - cyan }.sunkenWell(CircleShape, edge))
        Spacer(
            modifier =
                Modifier
                    .matchParentSize()
                    .graphicsLayer { alpha = cyan * if (look.isEnabled) 1f else HALF }
                    .background(gradient, CircleShape)
                    .litFromAbove(CircleShape),
        )
        Spacer(
            modifier =
                Modifier
                    .size(size.dot)
                    .graphicsLayer {
                        scaleX = dot
                        scaleY = dot
                    }.background(colors.cardSurface1, CircleShape),
        )
    }
}

/** The card around an option. The chosen one has a cyan edge, and nothing behind it. */
@Composable
private fun Modifier.radioCard(
    look: RadioLook,
    source: InteractionSource,
): Modifier {
    val colors = LocalNockerlColors.current
    val edge: Color
    val thick: Dp
    if (look.isChosen) {
        edge = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
        thick = NockerlBorder.widthSelection
    } else {
        edge = colors.cardHairline
        thick = EDGE
    }
    return ringForKeys(source, corner = CORNER)
        .nockerlHardShadow(NockerlElevation.Level1, NockerlCardShape)
        .background(colors.cardSurface1, NockerlCardShape)
        .nockerlLitSurface(NockerlCardShape)
        .border(thick, edge, NockerlCardShape)
}

private const val ERROR = "Select an option to continue"

/**
 * Cards or tiles beside each other, all of them as wide and as high as each other. When one of them would have less room than
 * the [least] that it needs, they stand below each other.
 *
 * @param near between two of them, and [far] when there is as much room as [wide].
 */
internal class BesideEachOther(
    private val least: Dp,
    private val near: Dp,
    private val far: Dp = near,
    private val wide: Dp = 0.dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val cards = parts.single()
        if (cards.isEmpty()) return IntSize.Zero
        val gap = (if (width >= wide.roundToPx()) far else near).roundToPx()
        val between = gap * (cards.size - 1)
        val hasEnd = width != Constraints.Infinity
        val each = if (hasEnd) (width - between) / cards.size else cards.maxOf { it.wanted }
        if (hasEnd && each < least.roundToPx()) {
            var y = 0
            for (card in cards) {
                card.across(width).at(0, y)
                y += card.height + gap
            }
            return IntSize(width, y - gap)
        }
        val high = cards.maxOf { it.heightIn(each) }
        cards.forEachIndexed { i, card -> card.fill(IntSize(each, high)).at(i * (each + gap), 0) }
        return IntSize(each * cards.size + between, high)
    }
}

/** Options beside each other. */
private val Beside = RowsLayout(gap = Space.space4, betweenRows = 0.dp)

/** Above and below the words of an option, so that two of them with a second line stand 12 apart. */
private val ROW = 6.dp

/** Free in a card, with its edge. */
private val CARD = 17.dp
private val CORNER = 16.dp

/** Narrower than this, a card has no room for its words any more. */
private val LEAST_CARD = 160.dp

/** How much is left of an option that nobody can choose, and of the cyan of a chosen one. */
private const val PALE = 0.55f
private const val HALF = 0.5f

/** The times of the web. The dot goes a little too far, and comes back. */
private val FADE = tween<Float>(durationMillis = 160, easing = CubicBezierEasing(0.25f, 0.1f, 0.25f, 1f))
private val GROW = tween<Float>(durationMillis = 180, easing = CubicBezierEasing(0.34f, 1.56f, 0.64f, 1f))
