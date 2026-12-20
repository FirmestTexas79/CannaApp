package cz.cannaclub.cannaapp.ui.components

import android.graphics.Bitmap
import android.graphics.Color
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.draw.shadow
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.MultiFormatWriter
import cz.cannaclub.cannaapp.ui.theme.TextMuted

/**
 * Členský kód: jeden čárový kód (Code 128) + číslo pod ním.
 * Code 128 přečte laserová i 2D čtečka. Když čtečka nezabere, prodavač číslo opíše.
 * Pokladna Dotykačka podle pole "Čárový kód" sama načte zákazníka na účet.
 *
 * Zákazník: MemberCardOverlay (celá obrazovka). Obsluha: MemberBarcodeCompact v kartě zákazníka.
 */

@Composable
internal fun CodeImages(barcode: Bitmap?, height: Int, code: String, showDigits: Boolean) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (barcode != null) {
            Image(
                bitmap             = barcode.asImageBitmap(),
                contentDescription = "Čárový kód člena",
                modifier           = Modifier
                    .fillMaxWidth()
                    .height(height.dp),
                contentScale       = ContentScale.FillBounds,
                filterQuality      = FilterQuality.None   // ostré hrany → lepší čitelnost
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(height.dp)
                    .background(androidx.compose.ui.graphics.Color(0xFFF5F5F5)),
                contentAlignment = Alignment.Center
            ) { Text(text = "⚠️", fontSize = 32.sp) }
        }
        if (showDigits) {
            Text(
                text       = code.chunked(4).joinToString(" "),
                fontFamily = FontFamily.Monospace,
                fontSize   = 18.sp,
                color      = androidx.compose.ui.graphics.Color.Black
            )
        }
    }
}

/**
 * Celá obrazovka bílá + jas na maximum + displej nezhasne.
 * Čtečky tak displej přečtou mnohem líp.
 */
@Composable
internal fun FullscreenCode(
    barcode: Bitmap?,
    code: String,
    showDigits: Boolean,
    holderName: String? = null,
    onDismiss: () -> Unit
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties       = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        DisposableEffect(window) {
            window?.let { w ->
                val attrs = w.attributes
                attrs.screenBrightness = 1f
                w.attributes = attrs
                w.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

            }
            onDispose { }
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(androidx.compose.ui.graphics.Color.White)
                .clickable { onDismiss() }
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                androidx.compose.foundation.Image(
                    painter            = androidx.compose.ui.res.painterResource(cz.cannaclub.cannaapp.R.drawable.canna_wordmark),
                    contentDescription = "CannaClub",
                    modifier           = Modifier.height(26.dp)
                )
                if (!holderName.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text  = holderName,
                        style = MaterialTheme.typography.titleLarge,
                        color = androidx.compose.ui.graphics.Color.Black
                    )
                }
                Spacer(modifier = Modifier.height(36.dp))
                CodeImages(barcode = barcode, height = 180, code = code, showDigits = showDigits)
                Spacer(modifier = Modifier.height(36.dp))
                Text(
                    text      = if (showDigits) "Ukaž prodavači k naskenování"
                                else "Kód pro pokladnu se ještě připravuje, zkus to za chvíli",
                    style     = MaterialTheme.typography.bodyMedium,
                    color     = TextMuted,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text  = "Klepnutím zavřeš",
                    style = MaterialTheme.typography.bodySmall,
                    color = cz.cannaclub.cannaapp.ui.theme.TextFaint
                )
            }
        }
    }
}

/**
 * Členská kartička přes celou obrazovku — z hlavní obrazovky i ze zkratky na ikoně.
 * Kreslí se přímo v okně aktivity (ne jako dialog), takže bílá sahá i pod stavovou lištu.
 * Po dobu zobrazení: jas na maximum, displej nezhasne. Zpět nebo klepnutí zavře.
 */
@Composable
fun MemberCardOverlay(
    code: String,
    ready: Boolean,
    holderName: String,
    onDismiss: () -> Unit,
    rank: cz.cannaclub.cannaapp.model.MemberRank? = null,
    points: Int? = null
) {
    val barcode = remember(code) { renderCode(code, BarcodeFormat.CODE_128, 900, 240) }
    val view    = LocalView.current
    val ink     = androidx.compose.ui.graphics.Color(0xFF1C1207)
    val cream   = androidx.compose.ui.graphics.Color(0xFFF7F0DE)
    val honey   = androidx.compose.ui.graphics.Color(0xFFD9A441)

    androidx.activity.compose.BackHandler { onDismiss() }
    DisposableEffect(Unit) {
        val window = (view.context as? android.app.Activity)?.window
        val before = window?.attributes?.screenBrightness
        window?.let { w ->
            w.attributes = w.attributes.apply { screenBrightness = 1f }
            w.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        onDispose {
            window?.let { w ->
                w.attributes = w.attributes.apply {
                    screenBrightness = before ?: android.view.WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                }
                w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }
    }
    // Kartička vyjede zdola s lehkým dojezdem
    val enter = remember { androidx.compose.animation.core.Animatable(0f) }
    LaunchedEffect(Unit) { enter.animateTo(1f, androidx.compose.animation.core.spring(dampingRatio = 0.7f, stiffness = 260f)) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(
                androidx.compose.ui.graphics.Color(0xFF526935), androidx.compose.ui.graphics.Color(0xFF26391F), androidx.compose.ui.graphics.Color(0xFF16220F))))
            .clickable(
                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                indication        = null
            ) { onDismiss() }
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 18.dp, vertical = 12.dp)
    ) {
        // Zavřít
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .size(46.dp)
                .clip(androidx.compose.foundation.shape.CircleShape)
                .background(cream.copy(alpha = 0.14f))
                .clickable { onDismiss() },
            contentAlignment = Alignment.Center
        ) { CannaIcon(cz.cannaclub.cannaapp.R.drawable.ic_close, tint = cream, size = 22.dp, contentDescription = "Zavřít") }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier.fillMaxSize()
        ) {
            androidx.compose.foundation.Image(
                painter            = androidx.compose.ui.res.painterResource(cz.cannaclub.cannaapp.R.drawable.canna_wordmark),
                contentDescription = "CannaClub",
                colorFilter        = androidx.compose.ui.graphics.ColorFilter.tint(cream),
                modifier           = Modifier.height(38.dp)
            )
            Spacer(Modifier.height(18.dp))
            if (rank != null) {
                RankEmblem(rank = rank, size = 92.dp)
                Spacer(Modifier.height(6.dp))
            }
            if (holderName.isNotBlank()) Text(holderName, style = MaterialTheme.typography.headlineMedium, color = cream, textAlign = TextAlign.Center)
            if (rank != null) Text(
                listOfNotNull(rank.label, points?.let { "$it bodů" }).joinToString(" · "),
                style = MaterialTheme.typography.bodyLarge, color = cream.copy(alpha = 0.75f)
            )
            Spacer(Modifier.height(24.dp))

            // ── Členská karta (bílá kvůli čtečce) ───────
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .graphicsLayer {
                        translationY = (1f - enter.value) * 260f
                        alpha = enter.value.coerceIn(0f, 1f)
                    }
                    .fillMaxWidth()
                    .shadow(18.dp, androidx.compose.foundation.shape.RoundedCornerShape(26.dp))
                    .clip(androidx.compose.foundation.shape.RoundedCornerShape(26.dp))
                    .background(androidx.compose.ui.graphics.Color.White)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(androidx.compose.ui.graphics.Brush.horizontalGradient(listOf(androidx.compose.ui.graphics.Color(0xFFF3D58C), honey)))
                        .padding(horizontal = 18.dp, vertical = 10.dp)
                ) {
                    Text("ČLENSKÁ KARTA", style = MaterialTheme.typography.labelLarge.copy(letterSpacing = 2.sp), color = ink, modifier = Modifier.weight(1f))
                    Text("CannaClub HK", style = MaterialTheme.typography.labelMedium, color = ink.copy(alpha = 0.7f))
                }
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 22.dp, bottom = 18.dp)
                ) {
                    CodeImages(barcode = barcode, height = 170, code = code, showDigits = ready)
                }
            }

            Spacer(Modifier.height(24.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(androidx.compose.foundation.shape.RoundedCornerShape(16.dp))
                    .background(cream.copy(alpha = 0.12f))
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                CannaIcon(cz.cannaclub.cannaapp.R.drawable.ic_scan, tint = honey, size = 22.dp)
                Spacer(Modifier.width(10.dp))
                Text(
                    text  = if (ready) "Podej telefon prodavači k naskenování" else "Kód pro pokladnu se ještě připravuje, zkus to za chvíli",
                    style = MaterialTheme.typography.bodyLarge,
                    color = cream
                )
            }
            Spacer(Modifier.height(10.dp))
            Text("Jas je na maximu · klepnutím zavřeš", style = MaterialTheme.typography.bodySmall, color = cream.copy(alpha = 0.55f))
        }
    }
}

internal fun renderCode(text: String, format: BarcodeFormat, width: Int, height: Int): Bitmap? = try {
    val hints = mapOf<EncodeHintType, Any>(EncodeHintType.MARGIN to 10)   // tichá zóna kolem kódu
    val matrix = MultiFormatWriter().encode(text, format, width, height, hints)
    val pixels = IntArray(matrix.width * matrix.height) { i ->
        if (matrix.get(i % matrix.width, i / matrix.width)) Color.BLACK else Color.WHITE
    }
    Bitmap.createBitmap(pixels, matrix.width, matrix.height, Bitmap.Config.ARGB_8888)
} catch (e: Exception) {
    android.util.Log.e("MemberCode", "Kód se nepodařilo vykreslit", e)
    null
}

/**
 * Čárový kód zákazníka pro obsluhu (karta zákazníka v adminu).
 * Klepnutím se zvětší na celou obrazovku — dá se naskenovat čtečkou
 * pokladny i z tabletu/telefonu obsluhy, když zákazník nemá telefon u sebe.
 */
@Composable
fun MemberBarcodeCompact(code: String) {
    var fullscreen by remember { mutableStateOf(false) }
    val barcode = remember(code) { renderCode(code, BarcodeFormat.CODE_128, 800, 200) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(androidx.compose.ui.graphics.Color.White)
            .clickable { fullscreen = true }
            .padding(horizontal = 14.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        CodeImages(barcode = barcode, height = 56, code = code, showDigits = true)
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text  = "Klepnutím zvětšíte",
            style = MaterialTheme.typography.labelSmall,
            color = TextMuted
        )
    }

    if (fullscreen) {
        FullscreenCode(barcode = barcode, code = code, showDigits = true) { fullscreen = false }
    }
}
