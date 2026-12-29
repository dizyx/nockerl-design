package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withLink
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlAvatar
import com.dizyx.nockerl.design.components.NockerlAvatarSize
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlBadgeVariant
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout.STACKED
import com.dizyx.nockerl.design.components.NockerlKeyValueSize.COMPACT
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolFamily
import com.dizyx.nockerl.design.components.NockerlToolStatus
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.tokens.NockerlCard

/** Gallery entries for **facts about one thing**. The content is the same as in the pictures of the web. */

/** What two tools were given. On a phone, the labels stand above the values. */
@ShowkaseComposable(name = "KeyValue · In a card", group = GROUP)
@Preview
@Composable
fun GalleryValues() = ValuesInCards()

@ShowkaseComposable(name = "KeyValue · In a card 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryValuesFoldable() = ValuesInCards()

@ShowkaseComposable(name = "KeyValue · In a card 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryValuesTablet() = ValuesInCards()

@Composable
private fun ValuesInCards() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlToolCard(
                name = "Edit",
                icon = FileIcon,
                line = "src/net/reconnect.ts",
                family = NockerlToolFamily.SHELL_FS,
                status = NockerlToolStatus.DONE,
                time = "0.1s",
                defaultExpanded = true,
            ) {
                NockerlKeyValue(
                    items =
                        listOf(
                            NockerlKeyValueItem("file_path", PATH, mono = true),
                            NockerlKeyValueItem("old_string", "const wait = 1000;\nawait sleep(wait);"),
                            NockerlKeyValueItem("new_string", CHANGE),
                            NockerlKeyValueItem("replace_all", false),
                        ),
                    size = COMPACT,
                )
            }
            NockerlToolCard(
                name = "Agent",
                icon = StarIcon,
                family = NockerlToolFamily.AGENT,
                status = NockerlToolStatus.RUNNING,
                time = "12s",
                defaultExpanded = true,
            ) {
                NockerlKeyValue(
                    items =
                        listOf(
                            NockerlKeyValueItem("description", "Find all uses of the storage"),
                            NockerlKeyValueItem("prompt", PROMPT),
                            NockerlKeyValueItem("timeout_ms", 600_000, mono = true),
                            NockerlKeyValueItem("dangerouslyDisableSandbox", true),
                            NockerlKeyValueItem("model"),
                        ),
                    size = COMPACT,
                )
            }
        }
    }
}

/** The facts of a session on a surface of their own, and some of them with the labels above. */
@ShowkaseComposable(name = "KeyValue · All kinds", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryValueKinds() {
    val link = nockerlProseStyle().link
    val items =
        listOf(
            NockerlKeyValueItem("Status") {
                NockerlBadge("Running", NockerlBadgeTone.SUCCESS, variant = NockerlBadgeVariant.SOLID)
            },
            NockerlKeyValueItem("Model", "Large 2.1"),
            NockerlKeyValueItem("Session", "sess_3kPq9veL2mZ", mono = true),
            NockerlKeyValueItem("Tokens", "128,420 in · 9,310 out", mono = true, copyText = "137730"),
            NockerlKeyValueItem("Owner") {
                NockerlAvatar(name = "Ada Lovelace", size = NockerlAvatarSize.XS)
                Text("Ada Lovelace")
            },
            NockerlKeyValueItem("Repository") {
                val address = LinkAnnotation.Url("https://github.com/dizyx/nockerl-design", link)
                Text(buildAnnotatedString { withLink(address) { append("dizyx/nockerl-design") } })
            },
            NockerlKeyValueItem("Last question", PROMPT),
            NockerlKeyValueItem("Domains", listOf("docs.astro.build", "nodejs.org")),
            NockerlKeyValueItem("Note", ""),
            NockerlKeyValueItem("Ended"),
        )
    GalleryGroupFullWidth {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            NockerlCard(Modifier.weight(1f)) { NockerlKeyValue(items) }
            NockerlCard(Modifier.weight(1f)) {
                NockerlKeyValue(items.subList(2, 7), layout = STACKED, maxLines = 2)
            }
        }
    }
}

/** Twice as large. The column of the labels grows along, so on a phone they stand above the values. */
@ShowkaseComposable(name = "KeyValue · Large font", group = GROUP)
@Preview
@Composable
fun GalleryValueLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = AGENT) {
                NockerlKeyValue(
                    items =
                        listOf(
                            NockerlKeyValueItem("file_path", PATH, mono = true),
                            NockerlKeyValueItem("prompt", PROMPT),
                            NockerlKeyValueItem("replace_all", false),
                        ),
                    size = COMPACT,
                )
            }
        }
    }
}

private const val PATH = "/home/patrick/projects/dashboard/packages/web/src/net/reconnect.ts"

private const val CHANGE =
    "const wait = Math.min(\n  30_000,\n  1000 * 2 ** attempt,\n);\nawait sleep(wait);\nattempt += 1;"

private const val PROMPT =
    "Find every place in the web app that reads or writes localStorage. Say for each one which key it uses, whether " +
        "a full storage is caught, and what happens in a private window. Do not change anything. When you are done, " +
        "give me a list with the file, the line and one sentence each, and say which of them you would repair first " +
        "and why."
