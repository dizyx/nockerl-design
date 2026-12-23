// Nockerl Design: Compose (Android) library builds.
// Greenfield Gradle project. Publishes the Kotlin/Compose
// side of the design system to Maven Central; the app is client #1.
// Versions mirror android-native's matrix (gradle/libs.versions.toml) so extracted
// code compiles unchanged: AGP 9.1.0 (built-in Kotlin, NO kotlin-android plugin),
// Compose BOM 2026.02.01. Kotlin is ahead of it on purpose: our own catalog says why.
pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode = RepositoriesMode.FAIL_ON_PROJECT_REPOS
    repositories {
        google()
        mavenCentral()
    }
}

// Fixed versions for libraries that the build tools bring along.
//
// The tools named below ask for old versions with known security holes. This raises them, and it
// is the only place that does. It works on what each library asks for, so it covers the plugins,
// every module, and the tools that the Android build plugin loads by itself without showing them
// in any dependency report. None of it changes what we publish.
//
// A version is only ever raised, never lowered. Once a tool asks for a fixed version itself, its
// line has no effect any more and can go.
@CacheableRule
abstract class FixedVersions : ComponentMetadataRule {
    override fun execute(context: ComponentMetadataContext) =
        context.details.allVariants {
            withDependencies { forEach { raise(it) } }
        }

    private fun raise(dependency: DirectDependencyMetadata) {
        val fixed = versions.entries.firstOrNull { dependency.module.toString().startsWith(it.key) }?.value ?: return
        if (isOlder(dependency.versionConstraint.requiredVersion, fixed)) {
            dependency.version { require(fixed) }
        }
    }

    // Compares the numbers only, so 1.79 is older than 1.87 and 32.0.1-jre is older than 33.8.0-jre.
    private fun isOlder(
        version: String,
        fixed: String,
    ): Boolean {
        val asked = numbersIn(version)
        val wanted = numbersIn(fixed)
        val (a, b) = asked.zip(wanted).firstOrNull { (a, b) -> a != b } ?: return asked.size < wanted.size
        return a < b
    }

    private fun numbersIn(version: String) = Regex("\\d+").findAll(version).map { it.value.toInt() }.toList()

    private companion object {
        // Each key is the start of "group:artifact".
        val versions =
            mapOf(
                // The Android build plugin, and the lint it runs during a release build. Robolectric
                // uses Bouncy Castle too.
                "org.bouncycastle:" to "1.87",
                "org.bitbucket.b_c:jose4j" to "0.9.7",
                "org.jdom:jdom2" to "2.0.6.1",
                "org.apache.commons:commons-lang3" to "3.22.0",
                "org.apache.httpcomponents:httpclient" to "4.5.14",
                // The same, and KSP. Only guava itself: listenablefuture has the same group, and the
                // published packages use that one.
                "com.google.guava:guava" to "33.8.0-jre",
                // The old Dokka that the Android build plugin writes our javadoc jar with.
                "com.fasterxml.jackson." to "2.18.13",
                "org.jsoup:jsoup" to "1.24.1",
                "org.jetbrains.kotlin:kotlin-stdlib" to "1.6.21",
                // Android's device tests. We never run them, but Gradle still resolves them.
                "io.netty:" to "4.1.142.Final",
                // ktlint.
                "ch.qos.logback:" to "1.5.38",
            )
    }
}

gradle.beforeProject {
    buildscript.dependencies.components.all(FixedVersions::class.java)
    dependencies.components.all(FixedVersions::class.java)
}

rootProject.name = "nockerl-design-compose"

include(":nockerl-design-tokens")
include(":nockerl-design-components")
// The maintained Showkase gallery + Roborazzi golden rail. NEVER published.
// It exists so the library proves its components visually (galleries
// live with the libraries) and the docs site consumes the golden PNGs.
include(":nockerl-design-gallery")
// The Kotlin examples from the docs, compiled. NEVER published. `bun run check:examples kotlin`
// writes its sources, so there is nothing in it to look at.
include(":nockerl-design-examples")
