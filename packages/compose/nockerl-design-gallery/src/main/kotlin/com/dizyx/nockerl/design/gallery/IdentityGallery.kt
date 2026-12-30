package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlAvatar
import com.dizyx.nockerl.design.components.NockerlAvatarSize
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeDot
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlBadgeVariant
import com.dizyx.nockerl.design.components.NockerlLanguageBadge
import com.dizyx.nockerl.design.components.NockerlLockup
import com.dizyx.nockerl.design.components.NockerlLogo
import com.dizyx.nockerl.design.components.NockerlLogoTone
import com.dizyx.nockerl.design.components.NockerlProduct
import com.dizyx.nockerl.design.components.NockerlProductMark
import com.dizyx.nockerl.design.components.NockerlStatusDot
import com.dizyx.nockerl.design.components.NockerlStatusDotStatus
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * Gallery entries for the **identity + state-marker family**: the avatar
 * ([NockerlAvatar]), the badge forms ([NockerlBadge] / [NockerlBadgeDot]), and
 * the semantic status dot ([NockerlStatusDot]).
 *
 * Live-state motion (the dot's pulse) is deliberately rendered STATIC here:
 * goldens must be deterministic; motion is documented in code + the docs site.
 *
 * @see GalleryGroup
 */

/** The avatar ramp: initials fallback across all five sizes, presence, and blank-name. */
@ShowkaseComposable(name = "Avatar · Sizes + fallback + presence", group = GROUP)
@Preview
@Composable
fun GalleryAvatars() {
    GalleryGroup {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NockerlAvatar(name = "Ada Lovelace", size = NockerlAvatarSize.XS)
            NockerlAvatar(name = "Ada Lovelace", size = NockerlAvatarSize.SM)
            NockerlAvatar(
                name = "Ada Lovelace",
                size = NockerlAvatarSize.MD,
                presence = LocalNockerlColors.current.dotActive,
            )
            NockerlAvatar(name = "Ada Lovelace", size = NockerlAvatarSize.LG)
            NockerlAvatar(name = "", size = NockerlAvatarSize.XL)
        }
    }
}

/** The badge forms: count (with the 99+ cap), bare dot, and the tonal pill pair. */
@Suppress("DEPRECATION") // the dot stays in the gallery until it goes with 3.0
@ShowkaseComposable(name = "Badge · Count + dot + pills", group = GROUP)
@Preview
@Composable
fun GalleryBadges() {
    GalleryGroup {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NockerlBadge(count = 3)
            NockerlLanguageBadge("TypeScript")
            NockerlLanguageBadge("kotlin")
            NockerlBadge(count = 120)
            NockerlBadgeDot(contentDescription = "Unseen activity")
        }
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NockerlBadge(text = "Draft", tone = NockerlBadgeTone.INFO)
            NockerlBadge(text = "CI failing", tone = NockerlBadgeTone.DANGER)
            NockerlBadge(text = "Low", tone = NockerlBadgeTone.WARNING)
            NockerlBadge(text = "Ready", tone = NockerlBadgeTone.SUCCESS)
            NockerlBadge(
                text = "Agent",
                tone = NockerlBadgeTone.AGENT,
                variant = NockerlBadgeVariant.SOLID,
            )
        }
    }
}

/** The semantic status-dot ladder (static: pulse is motion, not golden material). */
@ShowkaseComposable(name = "StatusDot · Semantic ladder", group = GROUP)
@Preview
@Composable
fun GalleryStatusDots() {
    GalleryGroup {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            NockerlStatusDotStatus.entries.forEach { status ->
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NockerlStatusDot(status = status)
                    Text(
                        text = status.accessibleName,
                        style = MaterialTheme.typography.labelMedium,
                        color = LocalNockerlColors.current.onCardMuted,
                    )
                }
            }
        }
    }
}

/** The brand lockup (law §11): mark + Nockerl (thin) + optional cyan product word, which brings its sign. */
@ShowkaseComposable(name = "Lockup · Brand lockup grammar", group = GROUP)
@Preview
@Composable
fun GalleryLockup() {
    GalleryGroup {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            // The logo alone: three peaks in three grays, on a cyan line.
            NockerlLogo(size = 32.dp)
            // "Nockerl" alone (extralight 200) keeps the peaks.
            NockerlLockup(size = 28.dp)
            // Each of our products: the cyan 400 word, and its own sign in front.
            for (product in listOf("Voice", "CtxMS", "Security", "Design")) {
                NockerlLockup(product = product, size = 28.dp)
            }
            // Stacked, larger: mark over the wordmark.
            NockerlLockup(product = "Voice", size = 40.dp, stacked = true)
        }
    }
}

/** The signs of Nockerl and its products in two sizes, and the logo on surfaces that keep their color. */
@ShowkaseComposable(name = "ProductMark · Every product + forced tones", group = GROUP)
@Preview
@Composable
fun GalleryProductMarks() {
    GalleryGroup {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            for (size in listOf(48.dp, 24.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    for (product in NockerlProduct.entries) NockerlProductMark(product, size = size)
                }
            }
            val grounds = mapOf(NockerlLogoTone.ON_DARK to Color.Black, NockerlLogoTone.ON_LIGHT to Color.White)
            for ((tone, ground) in grounds) {
                Row(
                    modifier = Modifier.background(ground).padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NockerlLogo(size = 32.dp, tone = tone)
                    NockerlLockup(product = "Voice", size = 28.dp, tone = tone)
                }
            }
        }
    }
}
