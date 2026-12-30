package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.components.NockerlPhoto
import com.dizyx.nockerl.design.components.NockerlPhotos
import kotlinx.coroutines.delay

/** The photos of a message: more than have room, a few, and one alone. */
@ShowkaseComposable(name = "Photos · In a message", group = GROUP)
@Preview
@Composable
fun GalleryPhotos() = MessagesWithPhotos()

@ShowkaseComposable(name = "Photos · In a message 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryPhotosFoldable() = MessagesWithPhotos()

@Composable
private fun MessagesWithPhotos() {
    ChatStage {
        Says(
            "Eight screens. Look at the fifth one first.",
            photosOf(
                PhoneScreen,
                WindowScreen,
                PhoneScreen,
                PhoneScreen,
                WindowScreen,
                PhoneScreen,
                PhoneScreen,
                WindowScreen,
            ),
        )
        Says("Two of a phone.", photosOf(PhoneScreen, PhoneScreen))
        Says("And this is the new page.", photosOf(WindowScreen))
    }
}

/** Shapes that are hard to place, a photo that still loads, and one that is no longer stored. */
@ShowkaseComposable(name = "Photos · Other shapes", group = GROUP)
@Preview
@Composable
fun GalleryPhotosOther() {
    val some = photosOf(PhoneScreen, PhoneScreen, PhoneScreen)
    ChatStage {
        Says("One line of text, a long page, and a small sign.", photosOf(1200 to 60, 1080 to 8000, 60 to 60))
        Says("One still loads.", some.mapIndexed { i, photo -> photo.copy(isLoading = i == 1) })
        Says("One is gone.", some.mapIndexed { i, photo -> photo.copy(isGone = i == 1) })
        Column(Modifier.width(200.dp)) { Says("In a narrow message.", photosOf(WindowScreen)) }
    }
}

/** Photos that have not loaded, in places of any shape. A tap tries one again, and this time it works. */
@ShowkaseComposable(name = "Photos · Not loaded", group = GROUP)
@Preview
@Composable
fun GalleryPhotosNotLoaded() =
    ChatStage {
        val square = 600 to 600
        val oneOfEach = photosOf(PhoneScreen, square, square).map { it.copy(isGone = it.id == "2") }
        TriesAgain("The roof, the pump and the tank.", oneOfEach, "1")
        TriesAgain("Narrow ones.", photosOf(PhoneScreen, PhoneScreen, 1080 to 8000), "0", "1", "2")
        TriesAgain("A low one.", photosOf(1200 to 60), "0")
        TriesAgain("One of a window.", photosOf(WindowScreen), "0")
    }

@Composable
private fun TriesAgain(
    words: String,
    photos: List<NockerlPhoto>,
    vararg missing: String,
) {
    var failed by remember { mutableStateOf(missing.toSet()) }
    var tried by remember { mutableStateOf(emptySet<String>()) }
    LaunchedEffect(tried) {
        delay(1_500)
        tried = emptySet()
    }
    val now = photos.map { it.copy(hasFailed = it.id in failed, isLoading = it.id in tried) }
    Says(words, now) { id ->
        failed -= id
        tried += id
    }
}

@Composable
private fun Says(
    words: String,
    photos: List<NockerlPhoto>,
    onRetry: ((String) -> Unit)? = null,
) = Box(Modifier.padding(top = 16.dp)) {
    val media = @Composable { NockerlPhotos(photos, onRetry = onRetry) }
    NockerlMessage(from = NockerlMessageFrom.USER, media = media) { Text(words) }
}

internal val PhoneScreen = 390 to 844
internal val WindowScreen = 1280 to 800

internal fun photosOf(vararg sizes: Pair<Int, Int>): List<NockerlPhoto> =
    sizes.mapIndexed { i, (width, height) ->
        NockerlPhoto("$i", "Photo ${i + 1}", width, height) { Picture(i) }
    }

/** Something to look at, with an upper and a lower end. */
@Composable
private fun Picture(index: Int) {
    val (sky, ground) = listOf(0xFF1D3A5F to 0xFF6BA3D6, 0xFF3B2A4A to 0xFFE39A7B, 0xFF16302B to 0xFF7FC6A4)[index % 3]
    Box(
        modifier = Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(sky), Color(ground)))),
        contentAlignment = Alignment.Center,
    ) { Text("${index + 1}", color = Color.White) }
}
