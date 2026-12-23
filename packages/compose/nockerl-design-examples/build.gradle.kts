// :nockerl-design-examples: every Kotlin example from the docs, compiled. NEVER published.
//
// There is no source here. `bun run check:examples kotlin` writes one file for each example into
// build/generated/examples and compiles this module, the way an app would that uses the library.
// Run the task without the script and there is nothing to compile.
plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.dizyx.nockerl.design.examples"
    compileSdk = 35

    defaultConfig {
        minSdk = 26
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlin {
        compilerOptions {
            jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
        }
    }

    buildFeatures {
        compose = true
    }

    sourceSets.named("main") {
        kotlin.directories.add("build/generated/examples")
    }
}

// The examples are written to be read, and the docs have their own rules for that.
ktlint {
    filter {
        exclude { it.file.path.contains("/build/generated/") }
    }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(project(":nockerl-design-components"))
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.compose.material.icons.extended)
    implementation(libs.androidx.activity.compose)
}
