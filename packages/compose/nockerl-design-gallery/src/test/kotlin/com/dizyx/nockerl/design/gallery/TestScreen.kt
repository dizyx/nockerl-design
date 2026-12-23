package com.dizyx.nockerl.design.gallery

import android.content.ComponentName
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onRoot
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.RoborazziOptions
import com.github.takahirom.roborazzi.RoborazziTaskType
import com.github.takahirom.roborazzi.captureRoboImage
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import java.io.File

/** `runComposeUiTest` shows its content in a plain activity, which this module's manifest does not declare. */
internal fun declareHostActivity() {
    val app = RuntimeEnvironment.getApplication()
    shadowOf(app.packageManager).addActivityIfNotPresent(ComponentName(app, ComponentActivity::class.java))
}

/**
 * What is on the screen right now. It never becomes a golden. Compose's own `captureToImage`
 * waits for a redraw that Robolectric does not report, so this goes through Roborazzi.
 */
@OptIn(ExperimentalTestApi::class, ExperimentalRoborazziApi::class)
internal fun ComposeUiTest.screenshot(): Bitmap {
    val file = File.createTempFile("screenshot", ".png")
    onRoot().captureRoboImage(file.path, roborazziOptions = RoborazziOptions(taskType = RoborazziTaskType.Record))
    return BitmapFactory.decodeFile(file.path).also { file.delete() }
}
