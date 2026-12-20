package cz.cannaclub.cannaapp.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Tmavé téma — warm dark s Cannaclub branding
private fun cannaColorScheme() = darkColorScheme(
    primary             = Sage,
    onPrimary           = Cream,
    secondary           = Gold,
    onSecondary         = Background,
    background          = Background,
    onBackground        = TextPrimary,
    surface             = Surface,
    onSurface           = TextPrimary,
    surfaceVariant      = CardDefault,
    onSurfaceVariant    = TextMuted,
    outline             = BorderNormal,
    error               = PointsRed,
    onError             = Cream,
    surfaceContainer    = PillBackground,
    surfaceContainerHigh = CardDefault,
)

@Composable
fun CannaAppTheme(
    content: @Composable () -> Unit
) {
    // Světlá / tmavá podle telefonu — barvy v Color.kt se přepnou samy
    val system = androidx.compose.foundation.isSystemInDarkTheme()
    val dark = when (CannaDark.mode) { "light" -> false; "dark" -> true; else -> system }
    if (CannaDark.on != dark) CannaDark.on = dark
    MaterialTheme(
        colorScheme = cannaColorScheme(),
        typography  = CannaTypography,
        content     = content
    )
}