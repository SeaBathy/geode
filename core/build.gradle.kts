import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("org.jetbrains.kotlin.multiplatform")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// One set of rules for both apps: a JVM library for Android, an ES module for the web.
kotlin {
    jvm { compilerOptions { jvmTarget.set(JvmTarget.JVM_17) } }
    js {
        browser()
        useEsModules()
        generateTypeScriptDefinitions()
        binaries.library()
        outputModuleName.set("geode-core")
    }
    sourceSets {
        commonMain.dependencies { api("org.jetbrains.kotlinx:kotlinx-serialization-json:1.10.0") }
        jvmTest.dependencies { implementation(kotlin("test-junit")) }
    }
}
