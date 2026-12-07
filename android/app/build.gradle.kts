plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android { namespace = "com.shayn.agent"; compileSdk = 35
 defaultConfig { applicationId = "com.shayn.agent"; minSdk = 21; targetSdk = 35; versionCode = 6; versionName = "1.5.0" }
 compileOptions {
  sourceCompatibility = JavaVersion.VERSION_17
  targetCompatibility = JavaVersion.VERSION_17
 }
 kotlinOptions {
  jvmTarget = "17"
 }
}
dependencies { implementation("androidx.core:core-ktx:1.15.0"); implementation("androidx.appcompat:appcompat:1.7.0"); implementation("androidx.activity:activity-ktx:1.10.0"); implementation("androidx.webkit:webkit:1.12.1") }
