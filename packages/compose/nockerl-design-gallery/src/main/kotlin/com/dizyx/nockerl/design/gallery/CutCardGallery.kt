package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.FormatAlignLeft
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.Dns
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.RadioButtonChecked
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Vibration
import androidx.compose.material.icons.outlined.Bolt
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlAvatar
import com.dizyx.nockerl.design.components.NockerlAvatarSize
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlCutCard
import com.dizyx.nockerl.design.components.NockerlCutPart
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlGroundChoice
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlListItem
import com.dizyx.nockerl.design.components.NockerlPageHead
import com.dizyx.nockerl.design.components.NockerlPageWord
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSwitch
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.Space

/** Shared sample parts for the Cut Card gallery scenes and tests (made-up names and values). */
@Composable
fun sampleCutCardParts(
    ground: NockerlGround = NockerlGround.PLATES,
    onGroundChange: (NockerlGround) -> Unit = {},
): List<NockerlCutPart> {
    val colors = LocalNockerlColors.current
    return listOf(
        NockerlCutPart(
            id = "look",
            name = "Appearance",
            sign = { Icon(Icons.Filled.Palette, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                var theme by remember { mutableStateOf("Dark") }
                Column(
                    modifier = Modifier.fillMaxWidth().padding(start = 16.dp, top = 2.dp, end = 16.dp, bottom = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    NockerlSegmented(
                        options = listOf("Dark", "Light", "System"),
                        selected = theme,
                        onSelect = { theme = it },
                        label = { it },
                    )
                    NockerlGroundChoice(value = ground, onChange = onGroundChange)
                }
            },
        ),
        NockerlCutPart(
            id = "sounds",
            name = "Sounds",
            sign = { Icon(Icons.Filled.Notifications, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                var replyOn by remember { mutableStateOf(true) }
                var inboxOn by remember { mutableStateOf(true) }
                NockerlListItem(
                    primary = "A reply is done",
                    leadingIcon = { Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = null) },
                    trailing = {
                        NockerlIconButton(
                            icon = Icons.Filled.PlayArrow,
                            contentDescription = "Listen to a reply is done",
                            onClick = {},
                            tint = colors.onCardMuted,
                            size = 40.dp,
                            iconSize = 18.dp,
                        )
                        NockerlSwitch(
                            checked = replyOn,
                            onCheckedChange = { replyOn = it },
                            contentDescription = "A reply is done",
                        )
                    },
                )
                NockerlListItem(
                    primary = "New in the inbox",
                    leadingIcon = { Icon(Icons.Filled.Inbox, contentDescription = null) },
                    trailing = {
                        NockerlIconButton(
                            icon = Icons.Filled.PlayArrow,
                            contentDescription = "Listen to new in the inbox",
                            onClick = {},
                            tint = colors.onCardMuted,
                            size = 40.dp,
                            iconSize = 18.dp,
                        )
                        NockerlSwitch(
                            checked = inboxOn,
                            onCheckedChange = { inboxOn = it },
                            contentDescription = "New in the inbox",
                        )
                    },
                )
            },
        ),
        NockerlCutPart(
            id = "voice",
            name = "Voice",
            sign = { Icon(Icons.Filled.Mic, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                var backup by remember { mutableStateOf("DeepInfra") }
                var hold by remember { mutableStateOf("Main") }
                var twice by remember { mutableStateOf("PM") }
                var vibrate by remember { mutableStateOf(true) }
                NockerlListItem(
                    primary = "Backup",
                    secondary = "When the cluster is off",
                    leadingIcon = { Icon(Icons.Filled.Cloud, contentDescription = null) },
                    trailing = {
                        NockerlSelect(
                            label = "Backup",
                            options = listOf("DeepInfra", "Venice"),
                            selected = backup,
                            onSelect = { backup = it },
                            optionLabel = { it },
                            quiet = true,
                        )
                    },
                )
                NockerlListItem(
                    primary = "Flic button",
                    secondary = "Paired",
                    leadingIcon = { Icon(Icons.Filled.RadioButtonChecked, contentDescription = null) },
                    chevron = true,
                    onClick = {},
                )
                NockerlListItem(
                    primary = "Hold",
                    secondary = "A quick message",
                    leadingIcon = { Icon(Icons.Outlined.Bolt, contentDescription = null) },
                    trailing = {
                        NockerlSelect(
                            label = "Hold",
                            options = listOf("Main", "PM", "Builder 1"),
                            selected = hold,
                            onSelect = { hold = it },
                            optionLabel = { it },
                            quiet = true,
                        )
                    },
                )
                NockerlListItem(
                    primary = "Press twice",
                    secondary = "A long message",
                    leadingIcon = { Icon(Icons.AutoMirrored.Filled.FormatAlignLeft, contentDescription = null) },
                    trailing = {
                        NockerlSelect(
                            label = "Press twice",
                            options = listOf("Main", "PM", "Builder 1"),
                            selected = twice,
                            onSelect = { twice = it },
                            optionLabel = { it },
                            quiet = true,
                        )
                    },
                )
                NockerlListItem(
                    primary = "Vibrate",
                    leadingIcon = { Icon(Icons.Filled.Vibration, contentDescription = null) },
                    trailing = {
                        NockerlSwitch(
                            checked = vibrate,
                            onCheckedChange = { vibrate = it },
                            contentDescription = "Vibrate",
                        )
                    },
                )
            },
        ),
        NockerlCutPart(
            id = "account",
            name = "Account",
            sign = { NockerlAvatar(name = "Ada Lovelace", size = NockerlAvatarSize.LG) },
            content = {
                var finger by remember { mutableStateOf(true) }
                NockerlListItem(
                    primary = "Ada Lovelace",
                    secondary = "ada@garden.example",
                    leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null) },
                )
                NockerlListItem(
                    primary = "Password",
                    leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                    chevron = true,
                    onClick = {},
                )
                NockerlListItem(
                    primary = "Fingerprint",
                    secondary = "Asks when the app opens",
                    leadingIcon = { Icon(Icons.Filled.Fingerprint, contentDescription = null) },
                    trailing = {
                        NockerlSwitch(
                            checked = finger,
                            onCheckedChange = { finger = it },
                            contentDescription = "Fingerprint",
                        )
                    },
                )
                NockerlListItem(
                    primary = "API tokens",
                    leadingIcon = { Icon(Icons.Filled.Key, contentDescription = null) },
                    trailing = { Text("3") },
                    chevron = true,
                    onClick = {},
                )
                NockerlListItem(
                    primary = "Log out",
                    leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null) },
                    onClick = {},
                )
            },
        ),
        NockerlCutPart(
            id = "server",
            name = "Server",
            sign = { Icon(Icons.Filled.Dns, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                NockerlListItem(
                    primary = "Stop all sessions",
                    secondary = "Timers and waiting messages, too",
                    leadingIcon = { Icon(Icons.Filled.Stop, contentDescription = null) },
                    trailing = {
                        NockerlButton(
                            text = "Stop",
                            onClick = {},
                            size = NockerlButtonSize.SM,
                            variant = NockerlButtonVariant.SECONDARY,
                        )
                    },
                )
                NockerlListItem(
                    primary = "Restart the gateway",
                    secondary = "The sessions go on by themselves",
                    leadingIcon = { Icon(Icons.Filled.Refresh, contentDescription = null) },
                    trailing = {
                        NockerlButton(
                            text = "Restart",
                            onClick = {},
                            size = NockerlButtonSize.SM,
                            variant = NockerlButtonVariant.SECONDARY,
                        )
                    },
                )
            },
        ),
    )
}

@Composable
private fun CutCardGalleryPage(initialOpen: String?) {
    var ground by remember { mutableStateOf(NockerlGround.PLATES) }
    val scroll = rememberScrollState()
    NockerlFacetedBackground(animate = false, ground = ground, modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(scroll).padding(bottom = 20.dp),
        ) {
            NockerlPageHead(
                pages = listOf(NockerlPageWord("settings", "Settings")),
                open = "settings",
            )
            NockerlCutCard(
                parts = sampleCutCardParts(ground = ground, onGroundChange = { ground = it }),
                defaultOpen = initialOpen,
                scrollState = scroll,
                modifier = Modifier.fillMaxWidth().padding(horizontal = Space.space3, vertical = Space.space2),
            )
        }
    }
}

@ShowkaseComposable(name = "Cut Card · Phone closed", group = GROUP, widthDp = 443, heightDp = 970)
@Preview
@Composable
fun GalleryCutCardClosedPhone() = CutCardGalleryPage(initialOpen = null)

@ShowkaseComposable(name = "Cut Card · Phone open rows", group = GROUP, widthDp = 443, heightDp = 970)
@Preview
@Composable
fun GalleryCutCardRowsPhone() = CutCardGalleryPage(initialOpen = "voice")

@ShowkaseComposable(name = "Cut Card · Fold open grounds", group = GROUP, widthDp = 852, heightDp = 883)
@Preview
@Composable
fun GalleryCutCardGroundsFold() = CutCardGalleryPage(initialOpen = "look")

@ShowkaseComposable(name = "Cut Card · Tablet closed", group = GROUP, widthDp = 1280, heightDp = 800)
@Preview
@Composable
fun GalleryCutCardClosedTablet() = CutCardGalleryPage(initialOpen = null)

@ShowkaseComposable(name = "Cut Card · Tablet open rows", group = GROUP, widthDp = 1280, heightDp = 800)
@Preview
@Composable
fun GalleryCutCardOpenTablet() = CutCardGalleryPage(initialOpen = "voice")
