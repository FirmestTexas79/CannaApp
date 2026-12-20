package cz.cannaclub.cannaapp.ui.theme

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color

/**
 * Světlá / tmavá verze. Přepíná se sama podle nastavení telefonu (CannaAppTheme).
 * Barvy jsou "getter" — při přepnutí se celá appka sama překreslí.
 * Tmavá verze = prodejna večer: tmavé teplé dřevo, rozsvícené výklenky, šalvějová zeleň.
 */
object CannaDark {
    var on by mutableStateOf(false)
    /** Volba v appce: "system" (podle telefonu), "light", "dark". Ukládá se v ThemePrefs. */
    var mode by mutableStateOf("system")
}

/** Uložení volby vzhledu (přežije restart appky). */
object ThemePrefs {
    private const val KEY = "theme_mode"
    fun load(ctx: android.content.Context) {
        CannaDark.mode = ctx.getSharedPreferences("canna_ui", android.content.Context.MODE_PRIVATE).getString(KEY, "system") ?: "system"
    }
    fun set(ctx: android.content.Context, mode: String) {
        CannaDark.mode = mode
        ctx.getSharedPreferences("canna_ui", android.content.Context.MODE_PRIVATE).edit().putString(KEY, mode).apply()
    }
}

private fun pick(light: Long, dark: Long) = Color(if (CannaDark.on) dark else light)

// ── Pozadí uživatelských obrazovek — o tón tmavší než pill ───
val Background: Color      get() = pick(0xFFD9CEBC, 0xFF14120E)
val AdminBackground: Color get() = pick(0xFF191007, 0xFF120C05)

val Surface: Color         get() = pick(0xFFEEE4CE, 0xFF201D17)   // dialogy, sheety
val PillBackground: Color  get() = pick(0xFFF5EDD8, 0xFF1B1814)   // pill
val CardDefault: Color     get() = pick(0xFFEBDFC6, 0xFF2A261F)   // karty uvnitř pillu
val CardHover: Color       get() = pick(0xFFE0D3B8, 0xFF332E26)

// ── Bordery ───────────────────────────────────────────────────
val BorderNormal: Color    get() = pick(0xFFCDBFA0, 0xFF403A30)
val BorderSoft: Color      get() = pick(0xFFD8CCBA, 0xFF332E27)

// ── Primární — zelená značky ──────────────────────────────────
val Sage: Color            get() = pick(0xFF3E5E35, 0xFF6E9A5C)
val SageDim: Color         get() = pick(0xFF2E4A28, 0xFF557A47)
val SageGlow: Color        get() = pick(0x2E3E5E35, 0x336E9A5C)
val SageLight: Color       get() = pick(0xFF5A7A50, 0xFF8DB37B)

// ── Akcenty ───────────────────────────────────────────────────
val Cream: Color           get() = pick(0xFF1C1207, 0xFFF3EBD9)   // titulek na pillu
val CreamDim: Color        get() = pick(0xFF4A3C28, 0xFFC9BDA4)
val Gold: Color            get() = pick(0xFFA8841E, 0xFFD2AC45)   // admin akcent
val GoldDim: Color         get() = pick(0x28A8841E, 0x33D2AC45)

// ── Stavové barvy ─────────────────────────────────────────────
val PointsRed: Color       get() = pick(0xFF8B3A38, 0xFFE07A72)
val PointsGreen: Color     get() = pick(0xFF3E5E35, 0xFF86B572)

// ── Text ──────────────────────────────────────────────────────
val TextPrimary: Color     get() = pick(0xFF1C1207, 0xFFF3EBD9)
val TextMuted: Color       get() = pick(0xFF6B5A3E, 0xFFBDAE92)
val TextFaint: Color       get() = pick(0xFF9A8B72, 0xFF857A67)

// ── Značka a hero karta (stejné ve světlé i tmavé) ────────────
val Brand: Color           get() = pick(0xFF526935, 0xFF4B6531)
val Forest: Color          get() = pick(0xFF26391F, 0xFF1E2E18)
val OnBrand                = Color(0xFFF7F0DE)   // krémový text na zelené
val Paper: Color           get() = pick(0xFFFFFCF5, 0xFF25211B)   // "papírová" karta
val Honey                  = Color(0xFFD9A441)

// ── Barvy ranků ───────────────────────────────────────────────
val RankSprout      = Color(0xFF7C9A5E)
val RankBronze      = Color(0xFFA86B3C)
val RankSilver      = Color(0xFF8A9096)
val RankGold        = Color(0xFFC39A2B)
val RankFamily      = Color(0xFF3E5E35)

// ── Dekorativní prvky ─────────────────────────────────────────
val LeafDecor: Color       get() = pick(0xBB3E5E35, 0x664E7A40)
val LeafDecorAdmin         = Color(0x55F5EDD8)
