package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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

private val SignPalette =
    drawing(
        "M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4" +
            "a1.75 1.75 0 0 1-1.4 2.8zM13.5 6.5h.01M17.5 10.5h.01M6.5 12.5h.01M8.5 7.5h.01",
        thick = 1f,
    )
private val SignBell =
    drawing(
        "M10.268 21a2 2 0 0 0 3.464 0" +
            "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",
        thick = 1f,
    )
private val SignMic =
    drawing("M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3", thick = 1f)
private val SignServer =
    drawing("M2 4h20v6H2zM2 14h20v6H2zM6 7h.01M6 17h.01", thick = 1f)

private val RowChat = drawing("M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", thick = 1.75f)
private val RowInbox =
    drawing(
        "M22 12h-6l-2 3h-4l-2-3H2" +
            "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
        thick = 1.75f,
    )
private val RowPlay = drawing("M6 4l14 8-14 8V4z", thick = 1.75f)
private val RowCloud = drawing("M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z", thick = 1.75f)
private val RowDisc =
    drawing("M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z", thick = 1.75f)
private val RowBolt = drawing("M13 2 3 14h9l-1 8 10-12h-9l1-8z", thick = 1.75f)
private val RowLines = drawing("M3 6h18M3 12h14M3 18h10", thick = 1.75f)
private val RowVibrate = drawing("M8 5h8v14H8zM4 8v8M20 8v8", thick = 1.75f)
private val RowUser =
    drawing("M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0Z", thick = 1.75f)
private val RowLock = drawing("M5 11h14v10H5zM7 11V7a5 5 0 0 1 10 0v4", thick = 1.75f)
private val RowFingerprint =
    drawing(
        "M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4M14 13.12c0 2.38 0 6.38-1 8.88" +
            "M2 16h.01M21.8 16c.2-2 .131-5.354 0-6M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" +
            "M8.65 22c.21-.66.45-1.32.57-2M9 6.8a6 6 0 0 1 9 5.2v2",
        thick = 1.75f,
    )
private val RowKey =
    drawing("M7.5 15.5a4.5 4.5 0 1 1 3.9-6.7L21 9v3h-2v2h-2v2h-3.1M7.5 11h.01", thick = 1.75f)
private val RowLogOut = drawing("M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9", thick = 1.75f)
private val SegMoon = drawing("M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z", thick = 1.75f)
private val SegSun =
    drawing(
        "M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0ZM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41" +
            "M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
        thick = 1.75f,
    )
private val SegSystem = drawing("M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 18a6 6 0 0 0 0-12v12z", thick = 1.75f)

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
            sign = { Icon(SignPalette, contentDescription = null, modifier = Modifier.size(48.dp)) },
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
                        segmentIcon = {
                            when (it) {
                                "Dark" -> SegMoon
                                "Light" -> SegSun
                                else -> SegSystem
                            }
                        },
                    )
                    NockerlGroundChoice(value = ground, onChange = onGroundChange)
                }
            },
        ),
        NockerlCutPart(
            id = "sounds",
            name = "Sounds",
            sign = { Icon(SignBell, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                var replyOn by remember { mutableStateOf(true) }
                var inboxOn by remember { mutableStateOf(true) }
                NockerlListItem(
                    primary = "A reply is done",
                    leadingIcon = { Icon(RowChat, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    trailing = {
                        NockerlIconButton(
                            icon = RowPlay,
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
                    leadingIcon = { Icon(RowInbox, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    trailing = {
                        NockerlIconButton(
                            icon = RowPlay,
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
            sign = { Icon(SignMic, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                var backup by remember { mutableStateOf("DeepInfra") }
                var hold by remember { mutableStateOf("Main") }
                var twice by remember { mutableStateOf("PM") }
                var vibrate by remember { mutableStateOf(true) }
                NockerlListItem(
                    primary = "Backup",
                    secondary = "When the cluster is off",
                    leadingIcon = { Icon(RowCloud, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
                    leadingIcon = { Icon(RowDisc, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    chevron = true,
                    onClick = {},
                )
                NockerlListItem(
                    primary = "Hold",
                    secondary = "A quick message",
                    leadingIcon = { Icon(RowBolt, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
                    leadingIcon = { Icon(RowLines, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
                    leadingIcon = { Icon(RowVibrate, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
                    leadingIcon = { Icon(RowUser, contentDescription = null, modifier = Modifier.size(18.dp)) },
                )
                NockerlListItem(
                    primary = "Password",
                    leadingIcon = { Icon(RowLock, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    chevron = true,
                    onClick = {},
                )
                NockerlListItem(
                    primary = "Fingerprint",
                    secondary = "Asks when the app opens",
                    leadingIcon = { Icon(RowFingerprint, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
                    leadingIcon = { Icon(RowKey, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    trailing = { Text("3") },
                    chevron = true,
                    onClick = {},
                )
                NockerlListItem(
                    primary = "Log out",
                    leadingIcon = { Icon(RowLogOut, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    onClick = {},
                )
            },
        ),
        NockerlCutPart(
            id = "server",
            name = "Server",
            sign = { Icon(SignServer, contentDescription = null, modifier = Modifier.size(48.dp)) },
            content = {
                NockerlListItem(
                    primary = "Stop all sessions",
                    secondary = "Timers and waiting messages, too",
                    leadingIcon = { Icon(StopIcon, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
                    leadingIcon = { Icon(RefreshIcon, contentDescription = null, modifier = Modifier.size(18.dp)) },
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
    NockerlFacetedBackground(animate = false, ground = ground, modifier = Modifier.fillMaxSize()) {
        NockerlCutCard(
            parts = sampleCutCardParts(ground = ground, onGroundChange = { ground = it }),
            defaultOpen = initialOpen,
            contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 16.dp),
            above = {
                NockerlPageHead(
                    pages = listOf(NockerlPageWord("settings", "Settings")),
                    open = "settings",
                )
            },
            modifier = Modifier.fillMaxSize(),
        )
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
