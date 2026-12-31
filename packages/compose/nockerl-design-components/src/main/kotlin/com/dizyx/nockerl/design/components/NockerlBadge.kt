package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.inkOn
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/**
 * The standardized **badge**: a PASSIVE state marker, never a control
 * (badge.mdx). Replaces the recolored M3 `Badge` + hand-rolled source pills
 * client #1 re-derives per call site. Three forms, mirroring the shipped Swift
 * `NockerlBadge`:
 * - [NockerlBadge] (count): a solid pill carrying an unread count, capped "99+".
 * - [NockerlBadgeDot]: a bare 8dp disc for unseen-but-uncounted activity.
 * - [NockerlBadge] (label): a pill naming a state; soft (gray, and only what needs
 *   somebody has a color) or solid (tone fill + contrast-picked ink).
 *
 * Tones map 1:1 onto semantic palette slots via [NockerlBadgeTone]. Something that has a
 * color of its own passes that instead. Count/dot default to [NockerlBadgeTone.DANGER]: the unread hue is
 * RATIFIED danger-red. Client #1's agent-orange inbox badge conforms
 * at swap time ([NockerlBadgeTone.AGENT] stays available for categorical uses).
 *
 * Anchoring: pin to a host with a plain `Box` overlay at the call site. This
 * library deliberately ships the badge itself, not a `BadgedBox` clone.
 */
@Composable
fun NockerlBadge(
    count: Int,
    modifier: Modifier = Modifier,
    tone: NockerlBadgeTone = NockerlBadgeTone.DANGER,
    contentDescription: String? = null,
) = NockerlBadge(count, tone.color(LocalNockerlColors.current), modifier, contentDescription)

/**
 * The same with a [color] of your own, for a count that belongs to something with a color, like a project. The number on
 * it is dark or light, whichever can be read.
 */
@Composable
fun NockerlBadge(
    count: Int,
    color: Color,
    modifier: Modifier = Modifier,
    contentDescription: String? = null,
) {
    val text = nockerlBadgeCountText(count)
    // Distinct local: the semantics receiver's `contentDescription` property shadows
    // the parameter inside the lambda (self-assignment trap).
    val accessibleName = contentDescription ?: text
    Box(
        modifier =
            modifier
                .semantics { this.contentDescription = accessibleName }
                .defaultMinSize(minWidth = BADGE_MIN_SIZE, minHeight = BADGE_MIN_SIZE)
                .clip(NockerlPillShape)
                .background(color),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = NockerlLabelWeight,
            color = LocalNockerlColors.current.inkOn(color),
            maxLines = 1,
            modifier = Modifier.padding(horizontal = 4.dp),
        )
    }
}

/**
 * The **label pill** form names a state ("Draft", "CI").
 *
 * A soft one is gray, because nobody can tap it, and a cyan one would look like a [NockerlChip]. Only
 * [NockerlBadgeTone.WARNING] and [NockerlBadgeTone.DANGER] have a color there.
 *
 * @param text the pill label (also the accessible name).
 * @param tone what it means. A solid one has its color.
 * @param modifier outer modifier.
 * @param variant soft (default) or solid fill.
 * @param mono render the label in the monospace family for a code / file-type /
 *   version pill (web parity: `NockerlBadge mono`). The tone is unchanged; for the
 *   quiet hue-free language tag use [NockerlLanguageBadge] instead.
 */
@Composable
fun NockerlBadge(
    text: String,
    tone: NockerlBadgeTone,
    modifier: Modifier = Modifier,
    variant: NockerlBadgeVariant = NockerlBadgeVariant.SOFT,
    mono: Boolean = false,
) {
    val colors = LocalNockerlColors.current
    val needsSomebody = tone == NockerlBadgeTone.WARNING || tone == NockerlBadgeTone.DANGER
    if (variant == NockerlBadgeVariant.SOLID || needsSomebody) {
        NockerlBadge(text, tone.color(colors), modifier, variant, mono)
    } else {
        // Without any color, a label that says something still stands out from one that only stands beside something.
        val isBeside = tone == NockerlBadgeTone.NEUTRAL || tone == NockerlBadgeTone.SUCCESS
        val gray = colors.onCardMuted
        val ink = if (isBeside) colors.softInk(gray) else colors.onCard
        LabelPill(text, gray.copy(alpha = BADGE_SOFT_WASH_ALPHA).asWash(), ink, mono, modifier)
    }
}

/**
 * The same with a [color] of your own, for something that has one, like a label that somebody has made. The words on a
 * soft one are half that color and half the color of all other words on the card (`softInk`).
 */
@Composable
fun NockerlBadge(
    text: String,
    color: Color,
    modifier: Modifier = Modifier,
    variant: NockerlBadgeVariant = NockerlBadgeVariant.SOFT,
    mono: Boolean = false,
) {
    val colors = LocalNockerlColors.current
    if (variant == NockerlBadgeVariant.SOLID) {
        LabelPill(text, color, colors.inkOn(color), mono, modifier)
    } else {
        LabelPill(text, color.copy(alpha = BADGE_SOFT_WASH_ALPHA).asWash(), colors.softInk(color), mono, modifier)
    }
}

/** A few words on their [ground]. */
@Composable
private fun LabelPill(
    text: String,
    ground: Color,
    ink: Color,
    mono: Boolean,
    modifier: Modifier,
) {
    val label = remember(text) { AnnotatedString(text).withLabels() }
    Box(
        modifier =
            modifier
                .defaultMinSize(minHeight = BADGE_MIN_SIZE)
                .clip(NockerlPillShape)
                .background(ground),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.let { if (mono) it.nockerlMono() else it },
            // The letters for code have only one weight.
            fontWeight = if (mono) null else NockerlLabelWeight,
            color = ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            inlineContent = labelsIn(label, MaterialTheme.typography.labelSmall.fontSize),
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 1.dp).sayingLabels(label),
        )
    }
}

/**
 * The bare **dot** form marks unseen-but-uncounted activity.
 *
 * @param contentDescription the REQUIRED accessible name (a bare dot has no text;
 *   an unnamed dot is the a11y breach, design-laws §13).
 * @param modifier outer modifier.
 * @param tone the semantic hue (defaults to the ratified danger-red unread hue).
 */
@Deprecated("Use NockerlStatusDot. This one goes with 3.0.")
@Suppress("DEPRECATION") // both of them go together
@Composable
fun NockerlBadgeDot(
    contentDescription: String,
    modifier: Modifier = Modifier,
    tone: NockerlBadgeTone = NockerlBadgeTone.DANGER,
) = NockerlBadgeDot(contentDescription, tone.color(LocalNockerlColors.current), modifier)

/** The same with a [color] of your own. */
@Deprecated("Use NockerlStatusDot. This one goes with 3.0.")
@Composable
fun NockerlBadgeDot(
    contentDescription: String,
    color: Color,
    modifier: Modifier = Modifier,
) {
    require(contentDescription.isNotBlank()) {
        "NockerlBadgeDot requires a non-empty accessible name: a bare dot has no text (design-laws §13)."
    }
    // Distinct local: see the count overload. The receiver property shadows the param.
    val accessibleName = contentDescription
    Box(
        modifier =
            modifier
                .semantics { this.contentDescription = accessibleName }
                .size(BADGE_DOT_SIZE)
                .clip(CircleShape)
                .background(color),
    )
}

/**
 * The semantic tone ladder, mirroring the Swift `NockerlBadgeTone` 1:1. On a soft label only [WARNING] and [DANGER] have
 * their color, and all others are gray.
 */
enum class NockerlBadgeTone {
    /** Brand cyan (`accentPrimary`). */
    ACCENT,

    /** Neutral role/meta label in muted card ink (react parity). */
    NEUTRAL,

    /** Status green (`statusSuccess`). */
    SUCCESS,

    /** Status amber (`statusWarning`). */
    WARNING,

    /** Status red (`statusError`). */
    DANGER,

    /** Status cyan-info (`statusInfo`). */
    INFO,

    /** Agent orange (`family.agent`), client #1's inbox-badge hue. */
    AGENT,
    ;

    /** Resolve the tone to its palette slot. */
    fun color(colors: NockerlColors): Color =
        when (this) {
            NEUTRAL -> colors.onCardMuted
            ACCENT -> colors.accentPrimary
            SUCCESS -> colors.statusSuccess
            WARNING -> colors.statusWarning
            DANGER -> colors.statusError
            INFO -> colors.statusInfo
            AGENT -> colors.family.agent
        }
}

/** Fill treatment of the label-pill form. */
enum class NockerlBadgeVariant {
    /**
     * The quiet default: gray, or its color at the fixed low-alpha wash when it needs
     * somebody, with words that are mixed with the card's ink so that they can be read.
     */
    SOFT,

    /** Solid tone fill with a contrast-picked ink (the loud form). */
    SOLID,
}

/**
 * The **language badge**: the first-class Badge variant for code-language
 * metadata ("typescript", "kotlin") on CodeBlock / DiffViewer / Markdown hosts.
 * Deliberately QUIET and hue-free: a language is metadata, never status. A soft
 * gray pill with a thin edge, so that it can be seen on every surface, and
 * MONOSPACE type. Labels normalize through the shared [nockerlLanguageLabel] contract
 * (trim + lowercase) so every host renders the identical tag.
 *
 * @param language the raw language name (any case); blank renders nothing.
 * @param modifier outer modifier.
 */
@Composable
fun NockerlLanguageBadge(
    language: String,
    modifier: Modifier = Modifier,
) {
    val label = nockerlLanguageLabel(language) ?: return
    EdgedPill(remember(label) { AnnotatedString(label).withLabels() }, modifier)
}

/** A short fact in the letters for code, on a soft gray pill with a thin edge. */
@Composable
internal fun EdgedPill(
    label: AnnotatedString,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val tone = colors.onCardMuted
    Box(
        modifier =
            modifier
                .defaultMinSize(minHeight = BADGE_MIN_SIZE)
                .clip(NockerlPillShape)
                .background(tone.copy(alpha = BADGE_SOFT_WASH_ALPHA).asWash())
                .border(width = 1.dp, color = tone.copy(alpha = PILL_EDGE_ALPHA), shape = NockerlPillShape),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.nockerlMono(),
            color = colors.softInk(tone),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            inlineContent = labelsIn(label, MaterialTheme.typography.labelSmall.fontSize),
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 1.dp).sayingLabels(label),
        )
    }
}

/**
 * The shared language-label normalization (identical on web + Swift):
 * trim + lowercase; blank in, `null` out ("TypeScript" -> "typescript").
 */
fun nockerlLanguageLabel(raw: String): String? {
    val trimmed = raw.trim().lowercase()
    return trimmed.ifEmpty { null }
}

/** Render text for a count: the raw number through 99, then the "99+" cap. */
internal fun nockerlBadgeCountText(count: Int): String = if (count > 99) "99+" else count.toString()

/** Bare-dot diameter (the ratified 8dp disc). */
private val BADGE_DOT_SIZE = 8.dp

/** Minimum count-pill square so single digits stay circular. */
private val BADGE_MIN_SIZE = 16.dp

/** The fixed tonal wash: the same 0.15 wash client #1's source pills use (law §5). */
private const val BADGE_SOFT_WASH_ALPHA = 0.15f

/** The edge of a pill in the letters for code. */
private const val PILL_EDGE_ALPHA = 0.3f
