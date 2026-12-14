import java.io.File
import java.util.Properties

// All the games in one Android app: the built web version, packed inside and shown full screen.
// Build the site first, from the web folder: npm run android
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val signing = Properties().apply {
    val f = System.getenv("GEODE_SIGNING")?.let(::File) ?: rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use(::load)
}

android {
    namespace = "io.github.seabathy.geode.arcade"
    compileSdk = 36
    defaultConfig {
        applicationId = "io.github.seabathy.geode.arcade"
        minSdk = 26
        targetSdk = 36
        versionCode = 37
        versionName = "1.3.6"
    }
    signingConfigs {
        if (signing.containsKey("storeFile")) create("release") {
            storeFile = file(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }
    buildTypes {
        debug { applicationIdSuffix = ".debug" }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    dependenciesInfo { includeInApk = false; includeInBundle = false }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    implementation("androidx.activity:activity:1.12.2")
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
}

val checkSite by tasks.registering {
    val index = file("src/main/assets/site/index.html")
    doLast { check(index.exists()) { "The games are missing. Run `npm run android` in the web folder first." } }
}
tasks.named("preBuild") { dependsOn(checkSite) }
